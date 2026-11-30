import { createClient } from "@supabase/supabase-js";

// Server-only data loading for the dashboard. Runs at build time and then at most once per
// revalidation window (see `revalidate` in page.tsx), never in the visitor's browser.

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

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

export type BetStats = {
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

export function winRate(stats: BetStats): number {
  const total = stats.wins + stats.losses;
  if (total === 0) return 0;
  return (stats.wins / total) * 100;
}

export function roi(stats: BetStats): number {
  const totalBets = stats.wins + stats.losses + stats.pushes;
  if (totalBets === 0) return 0;
  return (stats.pnl / (totalBets * 100)) * 100;
}

export type AllStats = {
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

export type DashboardData = { stats: AllStats; gamesGraded: number } | null;

const ODDS_COLUMNS =
  "game_id, bookmaker, ml_home, ml_away, spread_home, spread_home_price, spread_away, spread_away_price, total_over, total_over_price, total_under, total_under_price";

/**
 * Grade every final game that has odds. Throws on a Supabase error so a failed refresh keeps
 * serving the last good page instead of caching an error.
 */
export async function loadDashboardData(): Promise<DashboardData> {
  const [results, odds] = await Promise.all([
    fetchAllPages<ResultRow>((from, to) =>
      supabase.from("results").select("game_id, home_score, away_score, status").order("id").range(from, to)
    ),
    fetchAllPages<OddsRow>((from, to) =>
      supabase.from("odds").select(ODDS_COLUMNS).order("id").range(from, to)
    ),
  ]);
  if (results.error) throw new Error(`Failed to load results: ${JSON.stringify(results.error)}`);
  if (odds.error) throw new Error(`Failed to load odds: ${JSON.stringify(odds.error)}`);

  // Only completed games
  const finalResults = results.data.filter((r) => r.status === "final" || r.status == null);
  if (finalResults.length === 0) return null;

  // Group odds by game_id
  const oddsMap: Record<string, OddsRow[]> = {};
  for (const row of odds.data) {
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

  if (graded === 0) return null;
  return {
    gamesGraded: graded,
    stats: { over, under, homeML, awayML, favoriteML, underdogML, homeSpread, awaySpread, awayPlusOneHalf },
  };
}
