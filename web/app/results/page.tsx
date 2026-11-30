"use client";

import { useEffect, useState } from "react";
import supabase from "../supabase";
import { etDayStart, formatEtDay } from "../lib/et";
import { getSeasonStatus, type SeasonStatus } from "../lib/mlbSeason";
import OffseasonNotice from "../components/OffseasonNotice";

type GameResult = {
  game_id: string;
  home_score: number;
  away_score: number;
  status: string | null;
};

type GameOdds = {
  game_id: string;
  bookmaker: string;
  spread_home: number | null;
  total_over: number | null;
};

type Game = {
  id: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  status: string | null;
  result: GameResult | null;
  odds: GameOdds | null;
};

function signed(n: number) {
  return n > 0 ? `+${n}` : `${n}`;
}

// Which side covered the run line, using the home line (e.g. -1.5)
function runLineOutcome(game: Game, r: GameResult, o: GameOdds | null) {
  if (o?.spread_home == null) return null;
  const margin = r.home_score + o.spread_home - r.away_score;
  if (margin === 0) return `Run line push (${game.home_team} ${signed(o.spread_home)})`;
  return margin > 0
    ? `${game.home_team} ${signed(o.spread_home)} covered`
    : `${game.away_team} ${signed(-o.spread_home)} covered`;
}

function totalOutcome(r: GameResult, o: GameOdds | null) {
  if (o?.total_over == null) return null;
  const runs = r.home_score + r.away_score;
  if (runs === o.total_over) return `Push on ${o.total_over} · ${runs} runs`;
  return `${runs > o.total_over ? "Over" : "Under"} ${o.total_over} · ${runs} runs`;
}

export default function Results() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateLabel, setDateLabel] = useState("");
  const [seasonStatus, setSeasonStatus] = useState<SeasonStatus | null>(null);

  useEffect(() => {
    async function load() {
      // Yesterday's ET calendar day (DST-aware), so late-night ET games stay on the right day
      const yesterdayStart = etDayStart(-1);
      const todayET = etDayStart(0);
      setDateLabel(formatEtDay(yesterdayStart));

      const { data: gamesData } = await supabase
        .from("games")
        .select("*")
        .gte("commence_time", yesterdayStart.toISOString())
        .lt("commence_time", todayET.toISOString())
        .order("commence_time");

      if (!gamesData || gamesData.length === 0) {
        // No games: work out whether it's the offseason or just an off day
        setSeasonStatus(await getSeasonStatus());
        setLoading(false);
        return;
      }

      const gameIds = gamesData.map((g) => g.id);

      const { data: resultsData } = await supabase
        .from("results")
        .select("*")
        .in("game_id", gameIds)
        .order("recorded_at", { ascending: false });

      const { data: oddsData } = await supabase
        .from("odds")
        .select("game_id, bookmaker, spread_home, total_over")
        .in("game_id", gameIds);

      const resultsMap: Record<string, GameResult> = {};
      for (const r of resultsData || []) {
        if (!resultsMap[r.game_id]) resultsMap[r.game_id] = r;
      }

      const oddsMap: Record<string, GameOdds> = {};
      for (const o of oddsData || []) {
        if (!oddsMap[o.game_id]) oddsMap[o.game_id] = o;
      }

      setGames(
        gamesData.map((g) => ({
          ...g,
          result: resultsMap[g.id] || null,
          odds: oddsMap[g.id] || null,
        }))
      );
      setLoading(false);
    }
    load();
  }, []);

  const isPostponed = (g: Game) => g.status === "postponed" || g.result?.status === "postponed";
  const isFinal = (g: Game) => g.result?.status === "final" || (g.result != null && g.result.status == null);

  const finals = games.filter(isFinal);
  const postponed = games.filter((g) => !isFinal(g) && isPostponed(g));
  const pending = games.filter((g) => !isFinal(g) && !isPostponed(g));

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Yesterday&apos;s results</div>
          <h1 className="page-title">{dateLabel || " "}</h1>
          <p className="page-sub">Final scores with how the run line and total settled.</p>
        </div>
        {!loading && seasonStatus?.phase !== "offseason" && <span className="chip num">{finals.length} final</span>}
      </div>

      {loading ? (
        <div className="result-grid" aria-busy="true" aria-label="Loading results">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ height: 120 }} />
          ))}
        </div>
      ) : games.length === 0 ? (
        seasonStatus?.phase === "offseason" ? (
          <OffseasonNotice status={seasonStatus} />
        ) : (
          <div className="panel state state-empty">
            <strong>No games yesterday</strong>
            <span>Results are recorded each morning for the previous day&apos;s games.</span>
          </div>
        )
      ) : (
        <>
          {finals.length > 0 && (
            <section className="section">
              <div className="result-grid">
                {finals.map((game) => {
                  const r = game.result!;
                  const awayWon = r.away_score > r.home_score;
                  const homeWon = r.home_score > r.away_score;
                  const runLine = runLineOutcome(game, r, game.odds);
                  const total = totalOutcome(r, game.odds);

                  return (
                    <article key={game.id} className="panel result">
                      <div className="score-rows num">
                        <div className={`score-row ${awayWon ? "won" : ""}`}>
                          <span className="team-name">{game.away_team}</span>
                          <span className="score">{r.away_score}</span>
                        </div>
                        <div className={`score-row ${homeWon ? "won" : ""}`}>
                          <span className="team-name">{game.home_team}</span>
                          <span className="score">{r.home_score}</span>
                        </div>
                      </div>
                      <div className="outcomes num">
                        {runLine && <span className="outcome push">{runLine}</span>}
                        {total && <span className="outcome push">{total}</span>}
                        {!runLine && !total && <span className="outcome unknown">No lines recorded</span>}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {postponed.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Postponed</h2>
                <span className="section-meta num">{postponed.length}</span>
              </div>
              <div className="panel compact-list">
                {postponed.map((game) => (
                  <div key={game.id} className="compact-row">
                    <span>{game.away_team} @ {game.home_team}</span>
                    <span className="tag">PPD</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pending.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Awaiting results</h2>
                <span className="section-meta num">{pending.length}</span>
              </div>
              <div className="panel compact-list">
                {pending.map((game) => (
                  <div key={game.id} className="compact-row">
                    <span>{game.away_team} @ {game.home_team}</span>
                    <span className="tag">Pending</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
