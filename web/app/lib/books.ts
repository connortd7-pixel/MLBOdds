// Bookmakers the pipeline fetches, keyed by The Odds API's bookmaker keys.
// Keep in sync with the `bookmakers` param in pipeline/main.py.
// All are state-licensed US books and all count toward "best price".
// BetMGM, DraftKings and FanDuel since 2026; BetRivers, Bally Bet and betPARX from 2027.
// (Caesars is `williamhill_us` in The Odds API and needs a paid plan, so it isn't fetched.)

export const BOOKMAKERS = ["betmgm", "draftkings", "fanduel", "betrivers", "ballybet", "betparx"] as const;

export const BOOKMAKER_LABELS: Record<string, string> = {
  betmgm: "BetMGM",
  draftkings: "DraftKings",
  fanduel: "FanDuel",
  betrivers: "BetRivers",
  ballybet: "Bally Bet",
  betparx: "betPARX",
};

export function bookLabel(key: string): string {
  return BOOKMAKER_LABELS[key] ?? key;
}

/** First season each book was fetched. */
const BOOK_SINCE: Record<string, number> = {
  betmgm: 2026,
  draftkings: 2026,
  fanduel: 2026,
  betrivers: 2027,
  ballybet: 2027,
  betparx: 2027,
};

/** "BetMGM, DraftKings and FanDuel": the books fetched during `season`, as a readable list. */
export function booksForSeason(season: number): string {
  const names = BOOKMAKERS.filter((b) => (BOOK_SINCE[b] ?? 0) <= season).map(bookLabel);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");
}
