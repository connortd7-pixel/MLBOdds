import argparse
import os
from datetime import datetime, timezone, timedelta

import pytz
import requests
from supabase import create_client

supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

eastern = pytz.timezone("US/Eastern")

# Supabase's API returns at most 1000 rows per request, so larger reads must be paged.
PAGE_SIZE = 1000


def fetch_and_store():
    odds_api_key = os.environ["ODDS_API_KEY"]

    today = datetime.now(eastern)
    start_of_day = today.replace(hour=0, minute=0, second=0, microsecond=0)
    end_of_day = today.replace(hour=23, minute=59, second=59, microsecond=0)

    commence_from = start_of_day.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    commence_to = end_of_day.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    response = requests.get(
        "https://api.the-odds-api.com/v4/sports/baseball_mlb/odds",
        params={
            "apiKey": odds_api_key,
            "regions": "us",
            "markets": "spreads,totals,h2h",
            # Up to 10 bookmakers count as one "region", so this still costs 3 credits (3 markets).
            "bookmakers": "betmgm,draftkings,fanduel,betrivers,ballybet,betparx",
            "dateFormat": "iso",
            "oddsFormat": "american",
            "commenceTimeFrom": commence_from,
            "commenceTimeTo": commence_to
        }
    )

    print("Status code:", response.status_code)
    print("Response:", response.text)

    games = response.json()

    for game in games:
        # Upsert game (won't duplicate if run again)
        game_row = supabase.table("games").upsert({
            "api_game_id": game["id"],
            "home_team": game["home_team"],
            "away_team": game["away_team"],
            "commence_time": game["commence_time"]
        }, on_conflict="api_game_id").execute()

        game_id = game_row.data[0]["id"]

        # Loop each bookmaker
        for bookmaker in game["bookmakers"]:
            markets = {m["key"]: m["outcomes"] for m in bookmaker["markets"]}

            spreads = {o["name"]: o for o in markets.get("spreads", [])}
            totals = {o["name"]: o for o in markets.get("totals", [])}
            h2h = {o["name"]: o for o in markets.get("h2h", [])}

            supabase.table("odds").insert({
                "game_id": game_id,
                "bookmaker": bookmaker["key"],
                "fetched_at": datetime.now(timezone.utc).isoformat(),

                "spread_home": spreads.get(game["home_team"], {}).get("point"),
                "spread_home_price": spreads.get(game["home_team"], {}).get("price"),
                "spread_away": spreads.get(game["away_team"], {}).get("point"),
                "spread_away_price": spreads.get(game["away_team"], {}).get("price"),

                "total_over": totals.get("Over", {}).get("point"),
                "total_over_price": totals.get("Over", {}).get("price"),
                "total_under": totals.get("Under", {}).get("point"),
                "total_under_price": totals.get("Under", {}).get("price"),

                "ml_home": h2h.get(game["home_team"], {}).get("price"),
                "ml_away": h2h.get(game["away_team"], {}).get("price"),
            }).execute()


def load_games_between(start_utc, end_utc):
    """Return all games with commence_time in [start_utc, end_utc), paging past the 1000-row API cap."""
    rows = []
    offset = 0
    while True:
        page = (
            supabase.table("games")
            .select("id, home_team, away_team, commence_time")
            .gte("commence_time", start_utc.strftime("%Y-%m-%dT%H:%M:%SZ"))
            .lt("commence_time", end_utc.strftime("%Y-%m-%dT%H:%M:%SZ"))
            .order("commence_time")
            .order("id")
            .range(offset, offset + PAGE_SIZE - 1)
            .execute()
        )
        rows.extend(page.data)
        if len(page.data) < PAGE_SIZE:
            return rows
        offset += PAGE_SIZE


def fetch_and_store_results(start_date, end_date, dry_run=False):
    """Store final scores for games played on ET dates start_date..end_date (inclusive, YYYY-MM-DD)."""
    response = requests.get(
        "https://statsapi.mlb.com/api/v1/schedule",
        params={
            "sportId": 1,
            "startDate": start_date,
            "endDate": end_date,
            "hydrate": "linescore"
        }
    )
    response.raise_for_status()
    data = response.json()

    # Only load DB games near the requested dates. Loading the whole table silently
    # stopped at 1000 rows, which left most games after mid-June 2026 unmatched.
    # One day of padding each side covers late ET games that start after midnight UTC.
    window_start = eastern.localize(datetime.strptime(start_date, "%Y-%m-%d")) - timedelta(days=1)
    window_end = eastern.localize(datetime.strptime(end_date, "%Y-%m-%d")) + timedelta(days=2)
    db_games = load_games_between(window_start.astimezone(timezone.utc), window_end.astimezone(timezone.utc))

    # Build lookup from DB: (home_team, away_team, et_date) -> list of (commence_time, game_id)
    # Stored as a list to support doubleheaders (same matchup, same date, different times)
    game_lookup = {}
    for g in db_games:
        ct = datetime.fromisoformat(g["commence_time"].replace("Z", "+00:00"))
        et_date = ct.astimezone(eastern).strftime("%Y-%m-%d")
        key = (g["home_team"], g["away_team"], et_date)
        game_lookup.setdefault(key, []).append((ct, g["id"]))

    counts = {"final": 0, "postponed": 0, "not_found": 0}

    for date_entry in data.get("dates", []):
        for game in date_entry.get("games", []):
            detailed_state = game["status"]["detailedState"]
            if detailed_state not in ("Final", "Completed Early", "Postponed"):
                continue

            home_team = game["teams"]["home"]["team"]["name"]
            away_team = game["teams"]["away"]["team"]["name"]

            # Use gameDate (original scheduled time) converted to ET, not officialDate,
            # so postponed games match the original entry rather than the makeup game entry
            mlb_game_time = datetime.fromisoformat(game["gameDate"].replace("Z", "+00:00"))
            game_et_date = mlb_game_time.astimezone(eastern).strftime("%Y-%m-%d")

            candidates = game_lookup.get((home_team, away_team, game_et_date))
            if not candidates:
                print(f"Game not found in DB: {away_team} @ {home_team} ({game_et_date})")
                counts["not_found"] += 1
                continue

            # For doubleheaders, match by closest commence_time to the MLB Stats API game time
            # Remove the matched candidate so the second game can't reuse the same game_id
            best = min(candidates, key=lambda x: abs((x[0] - mlb_game_time).total_seconds()))
            candidates.remove(best)
            game_id = best[1]

            if detailed_state == "Postponed":
                row = {"game_id": game_id, "status": "postponed"}
                counts["postponed"] += 1
                msg = f"Marked postponed: {away_team} @ {home_team} ({game_et_date})"
            else:
                home_score = game["teams"]["home"]["score"]
                away_score = game["teams"]["away"]["score"]
                row = {
                    "game_id": game_id,
                    "status": "final",
                    "home_score": home_score,
                    "away_score": away_score,
                }
                counts["final"] += 1
                msg = f"Stored result: {away_team} @ {home_team} — {away_score}-{home_score}"

            if dry_run:
                msg = "[dry run] " + msg
            else:
                supabase.table("results").upsert(row, on_conflict="game_id").execute()
            print(msg)

    print(f"Results {start_date}..{end_date}: {counts}")
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fetch MLB odds and results into Supabase.")
    parser.add_argument("--start", help="Backfill results from this ET date (YYYY-MM-DD); skips the odds fetch")
    parser.add_argument("--end", help="Last ET date to backfill (defaults to yesterday)")
    parser.add_argument("--dry-run", action="store_true", help="Match games but don't write results")
    args = parser.parse_args()

    yesterday = (datetime.now(eastern) - timedelta(days=1)).strftime("%Y-%m-%d")

    if args.start:
        fetch_and_store_results(args.start, args.end or yesterday, dry_run=args.dry_run)
    else:
        # Results must run first so yesterday's games already exist when linking scores
        fetch_and_store_results(yesterday, yesterday, dry_run=args.dry_run)
        if not args.dry_run:
            fetch_and_store()
