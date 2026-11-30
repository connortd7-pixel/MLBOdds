// Watchlist: four betting patterns found in the 2026 data, tracked in later seasons as an
// out-of-sample test. The rules are FIXED as of Nov 2026 so later seasons are a fair test:
// don't tune thresholds to make 2027 look better. Add new patterns as new entries instead.
//
// All bets are a flat 1 unit at the best price across WATCHLIST_BOOKS unless the pattern says
// otherwise. Server-only (used by dashboard/stats.ts).

import type { OddsRow, ResultRow } from "./stats";

export const WATCHLIST_FOUND_IN = 2026;

/**
 * The books the patterns were found with. Fixed: books added later (BetRivers, Bally Bet and betPARX
 * from 2027) are excluded here, since an extra book improves every "best price" and would make later
 * seasons look better than 2026 for reasons unrelated to the pattern.
 */
export const WATCHLIST_BOOKS: readonly string[] = ["betmgm", "draftkings", "fanduel"];

/** Running mean / sample SD of per-bet profit in units. */
class Acc {
  n = 0;
  private sum = 0;
  private sumSq = 0;
  add(p: number) {
    this.n++;
    this.sum += p;
    this.sumSq += p * p;
  }
  get roi() {
    return this.n ? (this.sum / this.n) * 100 : 0;
  }
  /** ROI divided by its standard error: how many standard errors from break-even */
  get z() {
    if (this.n < 2) return 0;
    const mean = this.sum / this.n;
    const variance = (this.sumSq - this.n * mean * mean) / (this.n - 1);
    return variance > 0 ? mean / Math.sqrt(variance / this.n) : 0;
  }
  toJSON(): PatternStat {
    return { bets: this.n, roi: this.roi, z: this.z };
  }
}

export type PatternStat = { bets: number; roi: number; z: number };

export type WatchlistData = {
  /** 1. Line shopping: both sides of every game priced by all 3 books */
  shopping: { best: PatternStat; books: Record<string, PatternStat> };
  /** 2. Books disagree on the total: the better number vs the worse number */
  betterNumber: { overLow: PatternStat; underHigh: PatternStat; overHigh: PatternStat; underLow: PatternStat };
  /** 3. Totals of 8-8.5 where all books agree on the line */
  totals8: { under: PatternStat; over: PatternStat };
  /** 4. Underdogs priced +150 to +199 */
  dogs150: PatternStat;
};

const payout = (price: number) => (price > 0 ? price / 100 : 100 / Math.abs(price));

/** Profit in units for a 1-unit bet: win, lose, or push (0). */
function profit(outcome: number, price: number) {
  return outcome > 0 ? payout(price) : outcome < 0 ? -1 : 0;
}

function maxOf(rows: OddsRow[], field: keyof OddsRow, where: (r: OddsRow) => boolean = () => true): number | null {
  let best: number | null = null;
  for (const r of rows) {
    if (!where(r)) continue;
    const v = r[field] as number | null;
    if (v != null && (best === null || v > best)) best = v;
  }
  return best;
}

export function computeWatchlist(finalResults: ResultRow[], oddsByGame: Map<string, OddsRow[]>): WatchlistData {
  const shoppingBest = new Acc();
  const shoppingBooks = new Map<string, Acc>();
  const overLow = new Acc(), underHigh = new Acc(), overHigh = new Acc(), underLow = new Acc();
  const under8 = new Acc(), over8 = new Acc();
  const dogs = new Acc();

  for (const r of finalResults) {
    const rows = (oddsByGame.get(r.game_id) ?? []).filter((x) => WATCHLIST_BOOKS.includes(x.bookmaker));
    if (rows.length === 0) continue;
    const homeMargin = r.home_score - r.away_score;
    const runs = r.home_score + r.away_score;

    // 1. Line shopping: only games all three books priced on the moneyline, both sides bet.
    const mlRows = rows.filter((x) => x.ml_home != null && x.ml_away != null);
    if (new Set(mlRows.map((x) => x.bookmaker)).size === WATCHLIST_BOOKS.length) {
      for (const x of mlRows) {
        let acc = shoppingBooks.get(x.bookmaker);
        if (!acc) shoppingBooks.set(x.bookmaker, (acc = new Acc()));
        acc.add((profit(homeMargin, x.ml_home!) + profit(-homeMargin, x.ml_away!)) / 2);
      }
      const h = maxOf(mlRows, "ml_home")!;
      const a = maxOf(mlRows, "ml_away")!;
      shoppingBest.add((profit(homeMargin, h) + profit(-homeMargin, a)) / 2);
    }

    // 2 & 3. Totals
    const lines = [...new Set(rows.map((x) => x.total_over).filter((v): v is number => v != null))];
    if (lines.length > 1) {
      const lo = Math.min(...lines);
      const hi = Math.max(...lines);
      const atLo = (x: OddsRow) => x.total_over === lo;
      const atHi = (x: OddsRow) => x.total_over === hi;
      const pOverLo = maxOf(rows, "total_over_price", atLo);
      const pUnderHi = maxOf(rows, "total_under_price", atHi);
      const pOverHi = maxOf(rows, "total_over_price", atHi);
      const pUnderLo = maxOf(rows, "total_under_price", atLo);
      if (pOverLo != null) overLow.add(profit(runs - lo, pOverLo));
      if (pUnderHi != null) underHigh.add(profit(hi - runs, pUnderHi));
      if (pOverHi != null) overHigh.add(profit(runs - hi, pOverHi));
      if (pUnderLo != null) underLow.add(profit(lo - runs, pUnderLo));
    } else if (lines.length === 1 && lines[0] > 7.5 && lines[0] <= 8.5) {
      const line = lines[0];
      const pUnder = maxOf(rows, "total_under_price");
      const pOver = maxOf(rows, "total_over_price");
      if (pUnder != null) under8.add(profit(line - runs, pUnder));
      if (pOver != null) over8.add(profit(runs - line, pOver));
    }

    // 4. Underdogs +150 to +199 at the best price (games with both sides priced)
    const bestHome = maxOf(rows, "ml_home");
    const bestAway = maxOf(rows, "ml_away");
    if (bestHome != null && bestAway != null) {
      if (bestHome >= 150 && bestHome < 200) dogs.add(profit(homeMargin, bestHome));
      if (bestAway >= 150 && bestAway < 200) dogs.add(profit(-homeMargin, bestAway));
    }
  }

  return {
    shopping: {
      best: shoppingBest.toJSON(),
      books: Object.fromEntries([...shoppingBooks].map(([k, v]) => [k, v.toJSON()])),
    },
    betterNumber: { overLow: overLow.toJSON(), underHigh: underHigh.toJSON(), overHigh: overHigh.toJSON(), underLow: underLow.toJSON() },
    totals8: { under: under8.toJSON(), over: over8.toJSON() },
    dogs150: dogs.toJSON(),
  };
}
