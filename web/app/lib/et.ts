// Eastern Time day boundaries that respect daylight saving time.
// (Midnight ET is 04:00 UTC in summer but 05:00 UTC in winter.)

const TZ = "America/New_York";

function etOffset(at: Date): string {
  // e.g. "GMT-4" / "GMT-5" -> "-04:00" / "-05:00"
  const name = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "shortOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT-5";
  const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return "-05:00";
  return `${m[1]}${m[2].padStart(2, "0")}:${m[3] ?? "00"}`;
}

/** Start of the ET calendar day `daysFromToday` days from now (0 = today, -1 = yesterday). */
export function etDayStart(daysFromToday = 0, now = new Date()): Date {
  const todayYmd = now.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
  const [y, mo, d] = todayYmd.split("-").map(Number);
  const noon = new Date(Date.UTC(y, mo - 1, d + daysFromToday, 12));
  const ymd = noon.toISOString().slice(0, 10);
  // Guess with the noon offset, then re-check the offset at that instant: on the two days a year
  // when DST switches, midnight and noon have different offsets.
  const guess = new Date(`${ymd}T00:00:00${etOffset(noon)}`);
  return new Date(`${ymd}T00:00:00${etOffset(guess)}`);
}

/** "Sunday, November 29" for the ET day that starts at `dayStart`. */
export function formatEtDay(dayStart: Date): string {
  return new Date(dayStart.getTime() + 12 * 3600 * 1000).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TZ,
  });
}
