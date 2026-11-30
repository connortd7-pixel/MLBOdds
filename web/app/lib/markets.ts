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
