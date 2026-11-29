"use client";

import { useEffect, useState } from "react";
import supabase from "../supabase";

type OddsRow = {
  game_id: string;
  bookmaker: string;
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

type ResultRow = {
  game_id: string;
  home_score: number;
  away_score: number;
  status: string | null;
};

// Supabase's API returns at most 1000 rows per request no matter what .limit() asks for,
// so read in pages until a short page comes back. Queries must have a stable .order().
const PAGE_SIZE = 1000;

async function fetchAllPages<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<{ data: T[]; error: unknown }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await query(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

type BetStats = {
  wins: number;
  losses: number;
  pushes: number;
  pnl: number;
};

function initStats(): BetStats {
  return { wins: 0, losses: 0, pushes: 0, pnl: 0 };
}

function calcProfit(odds: number, won: boolean): number {
  if (!won) return -100;
  if (odds > 0) return 100 * (odds / 100);
  return 100 * (100 / Math.abs(odds));
}

// Returns the highest value for a field across all bookmaker rows (best line for bettor)
function bestOf(rows: OddsRow[], field: keyof OddsRow): number | null {
  let best: number | null = null;
  for (const r of rows) {
    const v = r[field] as number | null;
    if (v != null && (best === null || v > best)) best = v;
  }
  return best;
}

function recordBet(stats: BetStats, won: boolean, odds: number | null): void {
  if (odds == null) return;
  if (won) stats.wins++;
  else stats.losses++;
  stats.pnl += calcProfit(odds, won);
}

function recordPush(stats: BetStats): void {
  stats.pushes++;
}

function winRate(stats: BetStats): number {
  const total = stats.wins + stats.losses;
  if (total === 0) return 0;
  return (stats.wins / total) * 100;
}

function roi(stats: BetStats): number {
  const totalBets = stats.wins + stats.losses + stats.pushes;
  if (totalBets === 0) return 0;
  return (stats.pnl / (totalBets * 100)) * 100;
}


const fmtInt = new Intl.NumberFormat("en-US");

function formatPnL(pnl: number): string {
  const abs = fmtInt.format(Math.abs(Math.round(pnl)));
  return pnl >= 0 ? `+$${abs}` : `−$${abs}`;
}

function formatRoi(r: number): string {
  const abs = Math.abs(r).toFixed(1);
  return r >= 0 ? `+${abs}%` : `−${abs}%`;
}

// Within ±0.5% ROI counts as break-even: too close to call at this sample size.
const EVEN_BAND = 0.5;

type Tone = "gain" | "loss" | "even";

function toneOf(roiVal: number): Tone {
  if (roiVal >= EVEN_BAND) return "gain";
  if (roiVal <= -EVEN_BAND) return "loss";
  return "even";
}

const TONE_ICON: Record<Tone, string> = { gain: "▲", loss: "▼", even: "●" };
const TONE_TEXT: Record<Tone, string> = { gain: "profitable", loss: "losing", even: "about break-even" };

type AllStats = {
  over: BetStats;
  under: BetStats;
  homeML: BetStats;
  awayML: BetStats;
  favoriteML: BetStats;
  underdogML: BetStats;
  homeSpread: BetStats;
  awaySpread: BetStats;
  awayPlusOneHalf: BetStats;
};

type MarketKey = keyof AllStats;

const GROUPS: { title: string; meta: string; items: { key: MarketKey; label: string; note?: string }[] }[] = [
  {
    title: "Totals",
    meta: "Every game is one over bet and one under bet",
    items: [
      { key: "over", label: "Over" },
      { key: "under", label: "Under" },
    ],
  },
  {
    title: "Moneyline",
    meta: "Straight-up winner",
    items: [
      { key: "homeML", label: "Home" },
      { key: "awayML", label: "Away" },
      { key: "favoriteML", label: "Favorite" },
      { key: "underdogML", label: "Underdog" },
    ],
  },
  {
    title: "Run line",
    meta: "Usually ±1.5 runs",
    items: [
      { key: "homeSpread", label: "Home spread" },
      { key: "awaySpread", label: "Away spread" },
      { key: "awayPlusOneHalf", label: "Away +1.5", note: "Only games where the away side was +1.5" },
    ],
  },
];

const MARKET_LABEL: Record<MarketKey, string> = {
  over: "Over",
  under: "Under",
  homeML: "Home moneyline",
  awayML: "Away moneyline",
  favoriteML: "Favorite moneyline",
  underdogML: "Underdog moneyline",
  homeSpread: "Home run line",
  awaySpread: "Away run line",
  awayPlusOneHalf: "Away +1.5",
};

function StatCard({
  label,
  stats,
  scale,
  note,
}: {
  label: string;
  stats: BetStats;
  scale: number;
  note?: string;
}) {
  const decided = stats.wins + stats.losses;
  const bets = decided + stats.pushes;
  const roiVal = roi(stats);
  const tone = toneOf(roiVal);
  const barWidth = Math.min(50, (Math.abs(roiVal) / scale) * 50);

  return (
    <article className="panel stat-card" aria-label={`${label}: ${formatRoi(roiVal)} ROI, ${TONE_TEXT[tone]}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-count num">{fmtInt.format(bets)} bets</span>
      </div>

      <div className={`stat-roi num tone-${tone}`}>
        <span className="dir" aria-hidden="true">{TONE_ICON[tone]}</span>
        {bets === 0 ? "—" : formatRoi(roiVal)}
        <span className="stat-roi-label">ROI</span>
      </div>
      {note && <div className="stat-note">{note}</div>}

      <div className="roi-bar" aria-hidden="true">
        {bets > 0 && (
          <span
            className={`roi-fill ${tone}`}
            style={tone === "even" ? undefined : { width: `${barWidth}%` }}
          />
        )}
      </div>

      <div className="stat-facts num">
        <div>
          <div className="fact-label">P&amp;L</div>
          <div className="fact-value">{decided === 0 ? "—" : formatPnL(stats.pnl)}</div>
        </div>
        <div>
          <div className="fact-label">Win rate</div>
          <div className="fact-value">{decided === 0 ? "—" : `${winRate(stats).toFixed(1)}%`}</div>
        </div>
        <div>
          <div className="fact-label">Record</div>
          <div className="fact-value">
            {fmtInt.format(stats.wins)}–{fmtInt.format(stats.losses)}
            {stats.pushes > 0 ? `–${fmtInt.format(stats.pushes)}` : ""}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<AllStats | null>(null);
  const [gamesGraded, setGamesGraded] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      // Fetch all final game results
      const { data: resultsData, error: resultsErr } = await fetchAllPages<ResultRow>((from, to) =>
        supabase
          .from("results")
          .select("game_id, home_score, away_score, status")
          .order("id")
          .range(from, to)
      );

      if (resultsErr) {
        setError("Failed to load results.");
        setLoading(false);
        return;
      }

      if (!resultsData || resultsData.length === 0) {
        setLoading(false);
        return;
      }

      // Only completed games
      const finalResults = resultsData.filter(
        (r) => r.status === "final" || r.status == null
      );

      if (finalResults.length === 0) {
        setLoading(false);
        return;
      }

      const gameIds = finalResults.map((r: { game_id: string }) => r.game_id);

      // Fetch all odds for those games, batching IDs to stay under URL length limits
      const CHUNK = 400;
      const oddsRows: OddsRow[] = [];
      for (let i = 0; i < gameIds.length; i += CHUNK) {
        const chunk = gameIds.slice(i, i + CHUNK);
        const { data: chunkData, error: chunkErr } = await fetchAllPages<OddsRow>((from, to) =>
          supabase
            .from("odds")
            .select(
              "game_id, bookmaker, ml_home, ml_away, spread_home, spread_home_price, spread_away, spread_away_price, total_over, total_over_price, total_under, total_under_price"
            )
            .in("game_id", chunk)
            .order("id")
            .range(from, to)
        );

        if (chunkErr) {
          setError("Failed to load odds.");
          setLoading(false);
          return;
        }
        if (chunkData) oddsRows.push(...chunkData);
      }
      const oddsData = oddsRows;

      // Group odds by game_id
      const oddsMap: Record<string, OddsRow[]> = {};
      for (const row of oddsData || []) {
        if (!oddsMap[row.game_id]) oddsMap[row.game_id] = [];
        oddsMap[row.game_id].push(row);
      }

      // Accumulate stats
      const over = initStats();
      const under = initStats();
      const homeML = initStats();
      const awayML = initStats();
      const favoriteML = initStats();
      const underdogML = initStats();
      const homeSpread = initStats();
      const awaySpread = initStats();
      const awayPlusOneHalf = initStats();

      let graded = 0;
      for (const result of finalResults) {
        const rows: OddsRow[] = oddsMap[result.game_id];
        if (!rows || rows.length === 0) continue;
        graded++;

        const { home_score, away_score } = result;
        const totalRuns = home_score + away_score;
        const homeWon = home_score > away_score;
        const awayWon = away_score > home_score;

        // Best moneyline prices
        const bestMlHome = bestOf(rows, "ml_home");
        const bestMlAway = bestOf(rows, "ml_away");

        // Best spread prices
        const bestSpreadHomePrice = bestOf(rows, "spread_home_price");
        const bestSpreadAwayPrice = bestOf(rows, "spread_away_price");

        // Best totals prices
        const bestOverPrice = bestOf(rows, "total_over_price");
        const bestUnderPrice = bestOf(rows, "total_under_price");

        // Spread and total lines (consistent across books; take first non-null)
        const spreadHomeLine = rows.find((r) => r.spread_home != null)?.spread_home ?? null;
        const spreadAwayLine = rows.find((r) => r.spread_away != null)?.spread_away ?? null;
        const totalLine = rows.find((r) => r.total_over != null)?.total_over ?? null;

        // --- Over / Under ---
        if (totalLine != null) {
          const margin = totalRuns - totalLine;
          if (margin === 0) {
            recordPush(over);
            recordPush(under);
          } else {
            recordBet(over, margin > 0, bestOverPrice);
            recordBet(under, margin < 0, bestUnderPrice);
          }
        }

        // --- Home ML / Away ML ---
        recordBet(homeML, homeWon, bestMlHome);
        recordBet(awayML, awayWon, bestMlAway);

        // --- Favorite ML / Underdog ML ---
        // Lower (more negative) ML = favorite
        if (bestMlHome != null && bestMlAway != null) {
          const homeIsFavorite = bestMlHome < bestMlAway;
          if (homeIsFavorite) {
            recordBet(favoriteML, homeWon, bestMlHome);
            recordBet(underdogML, awayWon, bestMlAway);
          } else {
            recordBet(favoriteML, awayWon, bestMlAway);
            recordBet(underdogML, homeWon, bestMlHome);
          }
        }

        // --- Home Spread / Away Spread ---
        if (spreadHomeLine != null) {
          const homeMargin = home_score + spreadHomeLine - away_score;
          if (homeMargin === 0) recordPush(homeSpread);
          else recordBet(homeSpread, homeMargin > 0, bestSpreadHomePrice);
        }
        if (spreadAwayLine != null) {
          const awayMargin = away_score + spreadAwayLine - home_score;
          if (awayMargin === 0) recordPush(awaySpread);
          else recordBet(awaySpread, awayMargin > 0, bestSpreadAwayPrice);
        }

        // --- Away +1.5 (only games listed at that exact line) ---
        const awayPlusOneHalfRows = rows.filter((r) => r.spread_away === 1.5);
        if (awayPlusOneHalfRows.length > 0) {
          const bestPrice = awayPlusOneHalfRows.reduce<number | null>((best, r) => {
            if (r.spread_away_price == null) return best;
            return best === null || r.spread_away_price > best ? r.spread_away_price : best;
          }, null);
          const coversOneHalf = away_score + 1.5 > home_score;
          recordBet(awayPlusOneHalf, coversOneHalf, bestPrice);
        }
      }

      setGamesGraded(graded);
      setStats({ over, under, homeML, awayML, favoriteML, underdogML, homeSpread, awaySpread, awayPlusOneHalf });
      setLoading(false);
    }

    load();
  }, []);


  // Shared scale for every ROI bar so cards compare honestly; at least ±5%.
  const scale = stats
    ? Math.max(5, Math.ceil(Math.max(...Object.values(stats).map((s) => Math.abs(roi(s))))))
    : 5;

  const ranked = stats
    ? (Object.keys(stats) as MarketKey[])
        .filter((k) => stats[k].wins + stats[k].losses > 0)
        .sort((a, b) => roi(stats[b]) - roi(stats[a]))
    : [];
  const bestKey = ranked[0];
  const worstKey = ranked[ranked.length - 1];

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Season performance</div>
          <h1 className="page-title">What if you bet every game?</h1>
          <p className="page-sub">
            A flat $100 on each side of every graded game, always at the best price across BetMGM, DraftKings,
            and FanDuel.
          </p>
        </div>
        <div className="legend" aria-label="Legend">
          <span><span className="swatch" style={{ background: "var(--gain-bar)" }} />▲ Profitable</span>
          <span><span className="swatch" style={{ background: "var(--loss-bar)" }} />▼ Losing</span>
          <span><span className="swatch" style={{ background: "var(--ink-3)" }} />● Within ±{EVEN_BAND}%</span>
        </div>
      </div>

      {loading ? (
        <div aria-busy="true" aria-label="Loading performance">
          <div className="skeleton" style={{ height: 112, marginBottom: 32 }} />
          <div className="card-grid">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton" style={{ height: 190 }} />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="panel state state-empty">
          <strong>Couldn&apos;t load the dashboard</strong>
          <span>{error}</span>
        </div>
      ) : !stats ? (
        <div className="panel state state-empty">
          <strong>No graded games yet</strong>
          <span>Stats appear once games have both odds and final scores.</span>
        </div>
      ) : (
        <>
          <div className="panel summary">
            <div className="summary-item">
              <div className="summary-label">Games graded</div>
              <div className="summary-value summary-hero num">{fmtInt.format(gamesGraded)}</div>
              <div className="summary-detail">Final scores with posted odds</div>
            </div>
            {bestKey && (
              <div className="summary-item">
                <div className="summary-label">Best market</div>
                <div className={`summary-value num tone-${toneOf(roi(stats[bestKey]))}`}>
                  {TONE_ICON[toneOf(roi(stats[bestKey]))]} {formatRoi(roi(stats[bestKey]))}
                </div>
                <div className="summary-detail">{MARKET_LABEL[bestKey]}</div>
              </div>
            )}
            {worstKey && (
              <div className="summary-item">
                <div className="summary-label">Worst market</div>
                <div className={`summary-value num tone-${toneOf(roi(stats[worstKey]))}`}>
                  {TONE_ICON[toneOf(roi(stats[worstKey]))]} {formatRoi(roi(stats[worstKey]))}
                </div>
                <div className="summary-detail">{MARKET_LABEL[worstKey]}</div>
              </div>
            )}
          </div>

          {GROUPS.map((group) => (
            <section key={group.title} className="section">
              <div className="section-head">
                <h2 className="section-title">{group.title}</h2>
                <span className="section-meta">{group.meta}</span>
              </div>
              <div className="card-grid">
                {group.items.map((item) => (
                  <StatCard key={item.key} label={item.label} stats={stats[item.key]} scale={scale} note={item.note} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
