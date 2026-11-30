// Market size tiers by Nielsen TV market (DMA) rank, 2026-27 season.
// Source: Sports Media Watch, "Major pro and college sports teams ranked by market size"
// https://www.sportsmediawatch.com/nba-market-size-nfl-mlb-nhl-nielsen-ratings/
//
// Tier rule: DMA rank 1-10 = large, 11-20 = medium, 21+ = small.
// Exceptions, by judgment:
// - Blue Jays: Nielsen doesn't measure Canada. Toronto is Canada's largest market and the team
//   is broadcast nationally, so it's treated as large.
// - Athletics: ranked under Sacramento (#19), their temporary home. Las Vegas is #40, so they
//   move to small once they relocate.
//
// Keys must match team names exactly as stored in the games table (from The Odds API).

export type MarketTier = "large" | "medium" | "small";

export type MarketInfo = { tier: MarketTier; dmaRank: number | null; market: string };

export const MARKET_TIERS: { value: MarketTier; label: string; rule: string }[] = [
  { value: "large", label: "Large", rule: "Top-10 TV market" },
  { value: "medium", label: "Medium", rule: "TV market #11–20" },
  { value: "small", label: "Small", rule: "TV market #21+" },
];

export const TEAM_MARKETS: Record<string, MarketInfo> = {
  "New York Yankees": { tier: "large", dmaRank: 1, market: "New York" },
  "New York Mets": { tier: "large", dmaRank: 1, market: "New York" },
  "Los Angeles Dodgers": { tier: "large", dmaRank: 2, market: "Los Angeles" },
  "Los Angeles Angels": { tier: "large", dmaRank: 2, market: "Los Angeles" },
  "Chicago Cubs": { tier: "large", dmaRank: 3, market: "Chicago" },
  "Chicago White Sox": { tier: "large", dmaRank: 3, market: "Chicago" },
  "Texas Rangers": { tier: "large", dmaRank: 4, market: "Dallas–Ft. Worth" },
  "Philadelphia Phillies": { tier: "large", dmaRank: 5, market: "Philadelphia" },
  "Houston Astros": { tier: "large", dmaRank: 6, market: "Houston" },
  "Atlanta Braves": { tier: "large", dmaRank: 7, market: "Atlanta" },
  "Washington Nationals": { tier: "large", dmaRank: 8, market: "Washington, D.C." },
  "San Francisco Giants": { tier: "large", dmaRank: 9, market: "San Francisco–Oakland–San Jose" },
  "Boston Red Sox": { tier: "large", dmaRank: 10, market: "Boston" },
  "Toronto Blue Jays": { tier: "large", dmaRank: null, market: "Toronto (not in Nielsen)" },

  "Tampa Bay Rays": { tier: "medium", dmaRank: 11, market: "Tampa–St. Petersburg" },
  "Arizona Diamondbacks": { tier: "medium", dmaRank: 12, market: "Phoenix" },
  "Seattle Mariners": { tier: "medium", dmaRank: 13, market: "Seattle–Tacoma" },
  "Detroit Tigers": { tier: "medium", dmaRank: 15, market: "Detroit" },
  "Minnesota Twins": { tier: "medium", dmaRank: 16, market: "Minneapolis–St. Paul" },
  "Colorado Rockies": { tier: "medium", dmaRank: 17, market: "Denver" },
  "Miami Marlins": { tier: "medium", dmaRank: 18, market: "Miami–Ft. Lauderdale" },
  "Athletics": { tier: "medium", dmaRank: 19, market: "Sacramento–Stockton–Modesto" },
  "Cleveland Guardians": { tier: "medium", dmaRank: 20, market: "Cleveland–Akron" },

  "St. Louis Cardinals": { tier: "small", dmaRank: 25, market: "St. Louis" },
  "Pittsburgh Pirates": { tier: "small", dmaRank: 28, market: "Pittsburgh" },
  "Baltimore Orioles": { tier: "small", dmaRank: 29, market: "Baltimore" },
  "San Diego Padres": { tier: "small", dmaRank: 30, market: "San Diego" },
  "Kansas City Royals": { tier: "small", dmaRank: 35, market: "Kansas City" },
  "Cincinnati Reds": { tier: "small", dmaRank: 37, market: "Cincinnati" },
  "Milwaukee Brewers": { tier: "small", dmaRank: 39, market: "Milwaukee" },
};

// ---------------------------------------------------------------------------------------------
// 2026 average home attendance per game.
// Source: ESPN, "MLB Attendance Report - 2026" https://www.espn.com/mlb/attendance/_/year/2026
// Tier rule: equal thirds by average (top 10 = high, middle 10, bottom 10 = low). Unlike TV market
// rank there's no conventional cutoff, so thirds is the neutral split. Attendance is capped by
// ballpark size (e.g. the Athletics' temporary minor-league park), so it measures demand loosely.

export const TEAM_ATTENDANCE_2026: Record<string, number> = {
  "Los Angeles Dodgers": 49805,
  "New York Yankees": 41736,
  "San Diego Padres": 41321,
  "Toronto Blue Jays": 41220,
  "Philadelphia Phillies": 39883,
  "Chicago Cubs": 36661,
  "Seattle Mariners": 35558,
  "San Francisco Giants": 35269,
  "Boston Red Sox": 34905,
  "Atlanta Braves": 34573,
  "Milwaukee Brewers": 34431,
  "New York Mets": 33901,
  "Los Angeles Angels": 32492,
  "Houston Astros": 30519,
  "Texas Rangers": 29706,
  "Detroit Tigers": 28677,
  "Arizona Diamondbacks": 28254,
  "Colorado Rockies": 27721,
  "St. Louis Cardinals": 27579,
  "Cleveland Guardians": 25017,
  "Cincinnati Reds": 24588,
  "Chicago White Sox": 24523,
  "Baltimore Orioles": 22865,
  "Washington Nationals": 22705,
  "Minnesota Twins": 21486,
  "Pittsburgh Pirates": 21064,
  "Kansas City Royals": 18852,
  "Tampa Bay Rays": 17468,
  "Miami Marlins": 15074,
  "Athletics": 9867,
};

/** Rank (1 = highest) of each team by a numeric metric. */
function rankBy(values: Record<string, number>): Record<string, number> {
  const ranked = Object.entries(values).sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(ranked.map(([team], i) => [team, i + 1]));
}

const ATTENDANCE_RANK = rankBy(TEAM_ATTENDANCE_2026);

function thirds(rank: number): MarketTier {
  return rank <= 10 ? "large" : rank <= 20 ? "medium" : "small";
}

// ---------------------------------------------------------------------------------------------
// Tier bases: what "large / medium / small" is measured by. Add payroll here once there's a source.

export type TierBasis = "tv" | "attendance";

export type TeamTier = {
  tier: MarketTier;
  /** Short value shown next to the badge, e.g. "#11" or "17.5K" */
  detail: string;
  /** Longer hover text */
  title: string;
  /** Sort key within the basis: lower = bigger */
  order: number;
};

const fmtK = (n: number) => `${(n / 1000).toFixed(1)}K`;

export const TIER_BASES: {
  value: TierBasis;
  label: string;
  heading: string;
  rules: Record<MarketTier, string>;
  tierLabels: Record<MarketTier, string>;
  summary: string;
}[] = [
  {
    value: "tv",
    label: "TV market",
    heading: "By TV market",
    rules: { large: "Top-10 TV market", medium: "TV market #11–20", small: "TV market #21+" },
    tierLabels: { large: "Large", medium: "Medium", small: "Small" },
    summary: "Nielsen TV market rank: top 10, 11–20, 21+",
  },
  {
    value: "attendance",
    label: "Attendance",
    heading: "By attendance",
    rules: { large: "Top 10 in avg attendance", medium: "Middle 10", small: "Bottom 10" },
    tierLabels: { large: "High", medium: "Mid", small: "Low" },
    summary: "2026 average home attendance, in thirds",
  },
];

export function teamTier(basis: TierBasis, team: string): TeamTier | undefined {
  if (basis === "tv") {
    const m = TEAM_MARKETS[team];
    if (!m) return undefined;
    return {
      tier: m.tier,
      detail: m.dmaRank ? `#${m.dmaRank}` : "CAN",
      title: m.market,
      order: m.dmaRank ?? 0,
    };
  }
  const avg = TEAM_ATTENDANCE_2026[team];
  if (avg == null) return undefined;
  const rank = ATTENDANCE_RANK[team];
  return {
    tier: thirds(rank),
    detail: fmtK(avg),
    title: `${avg.toLocaleString("en-US")} per game · #${rank} of 30`,
    order: rank,
  };
}
