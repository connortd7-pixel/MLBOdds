"use client";

import { useEffect, useState } from "react";
import supabase from "./supabase";
import { etDayStart, formatEtDay } from "./lib/et";
import { BOOKMAKERS, BOOKMAKER_LABELS } from "./lib/books";
import { getSeasonStatus, type SeasonStatus } from "./lib/mlbSeason";
import OffseasonNotice from "./components/OffseasonNotice";

type OddsRow = {
  ml_home: number | null;
  ml_away: number | null;
  spread_home: number | null;
  spread_home_price: number | null;
  spread_away: number | null;
  spread_away_price: number | null;
  total_over: number | null;
  total_over_price: number | null;
  total_under: number | null;
  total_under_price: number | null;
};

type Game = {
  id: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  odds: Record<string, OddsRow>;
};

function formatOdds(val: number | null | undefined) {
  if (val == null) return "—";
  return val > 0 ? `+${val}` : `${val}`;
}

function formatTime(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    hour12: true,
  });
}

// Highest American price across books = best payout for the bettor
function bestOf(oddsMap: Record<string, OddsRow>, field: keyof OddsRow) {
  let best: number | null = null;
  for (const book of BOOKMAKERS) {
    const val = oddsMap[book]?.[field];
    if (val != null && (best === null || val > best)) best = val;
  }
  return best;
}

function Price({ value, best }: { value: number | null; best: number | null }) {
  const isBest = value != null && value === best;
  return <span className={isBest ? "best" : undefined}>{formatOdds(value)}</span>;
}

function Chevron() {
  return (
    <svg className="chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [todayLabel, setTodayLabel] = useState<string>("");
  const [seasonStatus, setSeasonStatus] = useState<SeasonStatus | null>(null);

  useEffect(() => {
    async function load() {
      // Today's ET calendar day (DST-aware)
      const todayET = etDayStart(0);
      const tomorrowET = etDayStart(1);
      setTodayLabel(formatEtDay(todayET));

      const { data: gamesData } = await supabase
        .from("games")
        .select("*")
        .gte("commence_time", todayET.toISOString())
        .lt("commence_time", tomorrowET.toISOString())
        .order("commence_time");

      if (!gamesData || gamesData.length === 0) {
        // No games: work out whether it's the offseason or just an off day
        setSeasonStatus(await getSeasonStatus());
        setLoading(false);
        return;
      }

      const gameIds = gamesData.map((g) => g.id);
      const { data: oddsData } = await supabase
        .from("odds")
        .select("*")
        .in("game_id", gameIds);

      // Build a map: game_id -> { bookmaker -> odds row }
      const oddsMap: Record<string, Record<string, OddsRow>> = {};
      for (const row of oddsData || []) {
        if (!oddsMap[row.game_id]) oddsMap[row.game_id] = {};
        oddsMap[row.game_id][row.bookmaker] = row;
      }

      setGames(gamesData.map((g) => ({ ...g, odds: oddsMap[g.id] || {} })));
      setLoading(false);
    }
    load();
  }, []);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Today&apos;s board</div>
          <h1 className="page-title">{todayLabel || " "}</h1>
          <p className="page-sub">Moneyline, run line, and totals across books. Tap a game to compare prices.</p>
        </div>
        {!loading && seasonStatus?.phase !== "offseason" && (
          <span className="chip num">{games.length} {games.length === 1 ? "game" : "games"}</span>
        )}
      </div>

      {loading ? (
        <div className="game-list" aria-busy="true" aria-label="Loading games">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 78 }} />
          ))}
        </div>
      ) : games.length === 0 ? (
        seasonStatus?.phase === "offseason" ? (
          <OffseasonNotice status={seasonStatus} />
        ) : (
          <div className="panel state state-empty">
            <strong>No games on the board today</strong>
            <span>Odds are fetched each morning at 10 AM ET.</span>
          </div>
        )
      ) : (
        <div className="game-list">
          {games.map((game) => {
            const isOpen = activeGame === game.id;
            const books = BOOKMAKERS.filter((b) => game.odds[b]);
            const best = {
              mlAway: bestOf(game.odds, "ml_away"),
              mlHome: bestOf(game.odds, "ml_home"),
              spreadAway: bestOf(game.odds, "spread_away_price"),
              spreadHome: bestOf(game.odds, "spread_home_price"),
              over: bestOf(game.odds, "total_over_price"),
              under: bestOf(game.odds, "total_under_price"),
            };
            const panelId = `odds-${game.id}`;

            return (
              <div key={game.id} className="panel game" data-open={isOpen}>
                <button
                  type="button"
                  className="game-summary"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setActiveGame(isOpen ? null : game.id)}
                >
                  <span className="game-time num">{formatTime(game.commence_time)}</span>
                  <span className="teams">
                    <span className="team-line">
                      <span className="team-name">
                        {game.away_team}
                        <span className="team-side">Away</span>
                      </span>
                      <span className="price-pill num" title="Best moneyline across books">
                        {formatOdds(best.mlAway)}
                      </span>
                    </span>
                    <span className="team-line">
                      <span className="team-name">
                        {game.home_team}
                        <span className="team-side">Home</span>
                      </span>
                      <span className="price-pill num" title="Best moneyline across books">
                        {formatOdds(best.mlHome)}
                      </span>
                    </span>
                  </span>
                  <Chevron />
                </button>

                {isOpen && (
                  <div className="odds-wrap" id={panelId}>
                    {books.length === 0 ? (
                      <div className="table-note">No prices posted yet.</div>
                    ) : (
                      <>
                        <table className="odds-table num">
                          <thead>
                            <tr>
                              <th scope="col">Book</th>
                              <th scope="col">Away ML</th>
                              <th scope="col">Home ML</th>
                              <th scope="col">Away run line</th>
                              <th scope="col">Home run line</th>
                              <th scope="col">Over</th>
                              <th scope="col">Under</th>
                            </tr>
                          </thead>
                          <tbody>
                            {books.map((book) => {
                              const o = game.odds[book];
                              return (
                                <tr key={book}>
                                  <th scope="row" className="book">{BOOKMAKER_LABELS[book]}</th>
                                  <td><Price value={o.ml_away} best={best.mlAway} /></td>
                                  <td><Price value={o.ml_home} best={best.mlHome} /></td>
                                  <td>
                                    {formatOdds(o.spread_away)}
                                    <span className="juice"><Price value={o.spread_away_price} best={best.spreadAway} /></span>
                                  </td>
                                  <td>
                                    {formatOdds(o.spread_home)}
                                    <span className="juice"><Price value={o.spread_home_price} best={best.spreadHome} /></span>
                                  </td>
                                  <td>
                                    {o.total_over ?? "—"}
                                    <span className="juice"><Price value={o.total_over_price} best={best.over} /></span>
                                  </td>
                                  <td>
                                    {o.total_under ?? "—"}
                                    <span className="juice"><Price value={o.total_under_price} best={best.under} /></span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="table-note">Highlighted prices are the best available for that bet.</div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
