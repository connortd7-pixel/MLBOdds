// Where we are in the MLB calendar, from MLB's public Stats API (no key; browser-friendly).
// Used to tell the offseason apart from an ordinary off day when there are no games.

const TZ = "America/New_York";

type MlbSeason = {
  regularSeasonStartDate?: string; // "2027-03-24"
  seasonEndDate?: string; // last game of the postseason, "2026-10-28"
  springStartDate?: string;
};

export type SeasonStatus =
  | { phase: "season" }
  | {
      phase: "offseason";
      /** The season that just ended (or, before Opening Day, last year's) */
      lastSeason: number;
      lastSeasonEnd?: string;
      nextSeason: number;
      openingDay?: string;
      springStart?: string;
    };

async function fetchSeason(year: number): Promise<MlbSeason | null> {
  try {
    const res = await fetch(`https://statsapi.mlb.com/api/v1/seasons/${year}?sportId=1`);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.seasons?.[0] ?? null;
  } catch {
    return null;
  }
}

export function etToday(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
}

/**
 * "season" between Opening Day and the last postseason game (inclusive), "offseason" otherwise.
 * Returns null if MLB's API can't be reached, so callers can fall back to a generic message.
 */
export async function getSeasonStatus(now = new Date()): Promise<SeasonStatus | null> {
  const today = etToday(now);
  const year = Number(today.slice(0, 4));
  const [prev, cur, next] = await Promise.all([fetchSeason(year - 1), fetchSeason(year), fetchSeason(year + 1)]);
  if (!cur?.regularSeasonStartDate || !cur.seasonEndDate) return null;

  if (today < cur.regularSeasonStartDate) {
    return {
      phase: "offseason",
      lastSeason: year - 1,
      lastSeasonEnd: prev?.seasonEndDate,
      nextSeason: year,
      openingDay: cur.regularSeasonStartDate,
      springStart: cur.springStartDate,
    };
  }
  if (today > cur.seasonEndDate) {
    return {
      phase: "offseason",
      lastSeason: year,
      lastSeasonEnd: cur.seasonEndDate,
      nextSeason: year + 1,
      openingDay: next?.regularSeasonStartDate,
      springStart: next?.springStartDate,
    };
  }
  return { phase: "season" };
}

/** "Wednesday, March 24, 2027" for a YYYY-MM-DD calendar date (no time zone shift). */
export function formatCalendarDate(ymd: string, opts: Intl.DateTimeFormatOptions = {}): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
    ...opts,
  });
}

/** Whole days from ET today until a YYYY-MM-DD date. */
export function daysUntil(ymd: string, now = new Date()): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(ymd) - toUtc(etToday(now))) / 86400000);
}
