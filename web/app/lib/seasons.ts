// Seasons are calendar years in Eastern Time. MLB's regular season and postseason both fall
// within one calendar year (spring training isn't in the data), so a game's season is simply the
// ET year it started in.

export function seasonOf(commenceTime: string): number {
  return Number(new Date(commenceTime).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).slice(0, 4));
}

/** Parse a route param like "2026" into a season, or null if it isn't a plausible year. */
export function parseSeasonParam(param: string): number | null {
  if (!/^\d{4}$/.test(param)) return null;
  const year = Number(param);
  return year >= 2000 && year <= 2100 ? year : null;
}

export type SeasonContext = {
  /** Seasons that have at least one graded game, oldest first */
  seasons: number[];
  /** The season being shown */
  season: number;
  /** True when this is the most recent season (served at the base URL) */
  isLatest: boolean;
};
