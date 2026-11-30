import {
  bestOf,
  fetchAllPages,
  initStats,
  recordBet,
  recordPush,
  supabase,
  type BetStats,
  type OddsRow,
  type ResultRow,
} from "../dashboard/stats";

// Server-only. Same rules as the dashboard: a flat $100 at the best price across books.

export type SplitStats = {
  games: number;
  ml: BetStats; // backing this team to win
  over: BetStats; // the over in this team's games
  under: BetStats; // the under in this team's games
};

export type Split = "all" | "home" | "away";

export type TeamRow = { team: string } & Record<Split, SplitStats>;

type GameRow = { id: string; home_team: string; away_team: string };

const ODDS_COLUMNS =
  "game_id, bookmaker, ml_home, ml_away, spread_home, spread_home_price, spread_away, spread_away_price, total_over, total_over_price, total_under, total_under_price";

function emptySplit(): SplitStats {
  return { games: 0, ml: initStats(), over: initStats(), under: initStats() };
}

/** Per-team moneyline and over/under results. Throws on a Supabase error (see dashboard/stats.ts). */
export async function loadTeamData(): Promise<{ teams: TeamRow[]; gamesGraded: number }> {
  const [games, results, odds] = await Promise.all([
    fetchAllPages<GameRow>((from, to) =>
      supabase.from("games").select("id, home_team, away_team").order("id").range(from, to)
    ),
    fetchAllPages<ResultRow>((from, to) =>
      supabase.from("results").select("game_id, home_score, away_score, status").order("id").range(from, to)
    ),
    fetchAllPages<OddsRow>((from, to) =>
      supabase.from("odds").select(ODDS_COLUMNS).order("id").range(from, to)
    ),
  ]);
  if (games.error) throw new Error(`Failed to load games: ${JSON.stringify(games.error)}`);
  if (results.error) throw new Error(`Failed to load results: ${JSON.stringify(results.error)}`);
  if (odds.error) throw new Error(`Failed to load odds: ${JSON.stringify(odds.error)}`);

  const gameById = new Map(games.data.map((g) => [g.id, g]));
  const oddsMap = new Map<string, OddsRow[]>();
  for (const row of odds.data) {
    const list = oddsMap.get(row.game_id);
    if (list) list.push(row);
    else oddsMap.set(row.game_id, [row]);
  }

  const teams = new Map<string, TeamRow>();
  const teamRow = (team: string) => {
    let row = teams.get(team);
    if (!row) {
      row = { team, all: emptySplit(), home: emptySplit(), away: emptySplit() };
      teams.set(team, row);
    }
    return row;
  };

  let gamesGraded = 0;
  for (const result of results.data) {
    if (!(result.status === "final" || result.status == null)) continue;
    const game = gameById.get(result.game_id);
    const rows = oddsMap.get(result.game_id);
    if (!game || !rows || rows.length === 0) continue;
    gamesGraded++;

    const { home_score, away_score } = result;
    const bestMlHome = bestOf(rows, "ml_home");
    const bestMlAway = bestOf(rows, "ml_away");
    const bestOverPrice = bestOf(rows, "total_over_price");
    const bestUnderPrice = bestOf(rows, "total_under_price");
    const totalLine = rows.find((r) => r.total_over != null)?.total_over ?? null;
    const totalMargin = totalLine == null ? null : home_score + away_score - totalLine;

    const sides = [
      { team: game.home_team, split: "home" as const, won: home_score > away_score, price: bestMlHome },
      { team: game.away_team, split: "away" as const, won: away_score > home_score, price: bestMlAway },
    ];

    for (const side of sides) {
      const row = teamRow(side.team);
      for (const s of [row.all, row[side.split]]) {
        s.games++;
        recordBet(s.ml, side.won, side.price);
        if (totalMargin === 0) {
          recordPush(s.over);
          recordPush(s.under);
        } else if (totalMargin != null) {
          recordBet(s.over, totalMargin > 0, bestOverPrice);
          recordBet(s.under, totalMargin < 0, bestUnderPrice);
        }
      }
    }
  }

  return { teams: [...teams.values()].sort((a, b) => a.team.localeCompare(b.team)), gamesGraded };
}
