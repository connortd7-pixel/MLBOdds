import { bookLabel } from "../lib/books";
import { fmtInt, formatRoi, TONE_ICON, toneOf } from "../lib/format";
import { WATCHLIST_BOOKS, WATCHLIST_FOUND_IN, type PatternStat, type WatchlistData } from "./watchlist";

const WATCHLIST_BOOK_NAMES = WATCHLIST_BOOKS.map(bookLabel).join(", ");

type Status = "Too early" | "Holding up" | "Not holding" | "Inconclusive";

// Below this many bets in the new season, any status is noise.
const MIN_BETS = 300;

function roiStatus(s: PatternStat): Status {
  if (s.bets < MIN_BETS) return "Too early";
  if (s.roi > 0 && s.z >= 1) return "Holding up";
  if (s.roi < 0 && s.z <= -1) return "Not holding";
  return "Inconclusive";
}

function gapStatus(gap: number, bets: number): Status {
  if (bets < MIN_BETS) return "Too early";
  return gap > 0 ? "Holding up" : "Not holding";
}

function Roi({ value, bets }: { value: number; bets: number }) {
  if (bets === 0) return <span className="tone-even">—</span>;
  const tone = toneOf(value);
  return (
    <span className={`roi-cell tone-${tone}`}>
      <span aria-hidden="true">{TONE_ICON[tone]}</span> {formatRoi(value)}
    </span>
  );
}

function Gap({ value, bets }: { value: number; bets: number }) {
  if (bets === 0) return <span className="tone-even">—</span>;
  const tone = toneOf(value);
  return (
    <span className={`roi-cell tone-${tone}`}>
      <span aria-hidden="true">{TONE_ICON[tone]}</span> {value >= 0 ? "+" : "−"}
      {Math.abs(value).toFixed(1)} pts
    </span>
  );
}

function shoppingGap(w: WatchlistData) {
  const books = Object.values(w.shopping.books);
  const avgBook = books.length ? books.reduce((a, b) => a + b.roi, 0) / books.length : 0;
  return { gap: w.shopping.best.roi - avgBook, bets: w.shopping.best.bets };
}

function betterNumberGap(w: WatchlistData) {
  const b = w.betterNumber;
  return {
    gap: ((b.overLow.roi - b.overHigh.roi) + (b.underHigh.roi - b.underLow.roi)) / 2,
    bets: b.overLow.bets,
  };
}

type Row = {
  name: string;
  rule: string;
  /** Main measure for the viewed season and (optionally) the baseline season */
  cell: (w: WatchlistData) => React.ReactNode;
  bets: (w: WatchlistData) => number;
  z: (w: WatchlistData) => number | null;
  detail: (w: WatchlistData) => string;
  status: (w: WatchlistData) => Status;
};

const ROWS: Row[] = [
  {
    name: "Shop all three books",
    rule: `Both sides of every game ${WATCHLIST_BOOK_NAMES} all priced: best price vs each single book`,
    cell: (w) => <Gap value={shoppingGap(w).gap} bets={shoppingGap(w).bets} />,
    bets: (w) => w.shopping.best.bets,
    z: () => null,
    detail: (w) =>
      `Best of 3: ${formatRoi(w.shopping.best.roi)}; ` +
      Object.entries(w.shopping.books)
        .sort((a, b) => b[1].roi - a[1].roi)
        .map(([k, v]) => `${bookLabel(k)} ${formatRoi(v.roi)}`)
        .join(", "),
    status: (w) => gapStatus(shoppingGap(w).gap, shoppingGap(w).bets),
  },
  {
    name: "Take the better total",
    rule: "When books post different totals: over at the lowest, under at the highest",
    cell: (w) => <Gap value={betterNumberGap(w).gap} bets={betterNumberGap(w).bets} />,
    bets: (w) => w.betterNumber.overLow.bets,
    z: () => null,
    detail: (w) => {
      const b = w.betterNumber;
      return `Better number: over ${formatRoi(b.overLow.roi)}, under ${formatRoi(b.underHigh.roi)}. Worse number: over ${formatRoi(b.overHigh.roi)}, under ${formatRoi(b.underLow.roi)}`;
    },
    status: (w) => gapStatus(betterNumberGap(w).gap, betterNumberGap(w).bets),
  },
  {
    name: "Unders on 8–8.5 totals",
    rule: "Under, when every book posts a total of 8 or 8.5",
    cell: (w) => <Roi value={w.totals8.under.roi} bets={w.totals8.under.bets} />,
    bets: (w) => w.totals8.under.bets,
    z: (w) => w.totals8.under.z,
    detail: (w) => `Overs on the same games: ${formatRoi(w.totals8.over.roi)}`,
    status: (w) => roiStatus(w.totals8.under),
  },
  {
    name: "Underdogs +150 to +199",
    rule: "Moneyline on any side priced +150 to +199 at the best book",
    cell: (w) => <Roi value={w.dogs150.roi} bets={w.dogs150.bets} />,
    bets: (w) => w.dogs150.bets,
    z: (w) => w.dogs150.z,
    detail: () => "Weakest of the four in 2026: strong April–June, flat July–October",
    status: (w) => roiStatus(w.dogs150),
  },
];

export default function WatchlistSection({
  season,
  watchlist,
}: {
  season: number;
  watchlist: { season: WatchlistData; baseline: WatchlistData | null };
}) {
  const { season: w, baseline } = watchlist;
  const inSample = season === WATCHLIST_FOUND_IN;

  return (
    <section className="section" id="watchlist">
      <div className="section-head">
        <h2 className="section-title">Watchlist</h2>
        <span className="section-meta">Patterns found in {WATCHLIST_FOUND_IN}, tested on later seasons</span>
      </div>
      <p className="data-note" role="note">
        {inSample
          ? `These are the ${WATCHLIST_FOUND_IN} numbers the patterns were found in, so they're expected to look ` +
            `better than they'll hold up. From ${WATCHLIST_FOUND_IN + 1}, this section tests the same fixed rules on ` +
            `new games. All patterns use only ${WATCHLIST_BOOK_NAMES}, the books they were found with. Research, not betting advice.`
          : `Out-of-sample test: the same rules, unchanged since ${WATCHLIST_FOUND_IN}, on ${season} games. A status ` +
            `needs at least ${MIN_BETS} bets; “Holding up” on an ROI means at least one standard error above zero. ` +
            `All patterns use only ${WATCHLIST_BOOK_NAMES}. Research, not betting advice.`}
      </p>
      <div className="panel table-wrap">
        <table className="data-table watchlist-table num">
          <thead>
            <tr>
              <th scope="col" className="sticky-col">Pattern</th>
              <th scope="col">Bets</th>
              <th scope="col" title="ROI, or the gap in ROI points for the comparison patterns">{season} result</th>
              <th scope="col" title="Standard errors from break-even (ROI patterns only)">z</th>
              {baseline && <th scope="col">{WATCHLIST_FOUND_IN} result</th>}
              {baseline && <th scope="col">Status</th>}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const z = row.z(w);
              const status = baseline ? row.status(w) : null;
              return (
                <tr key={row.name}>
                  <th scope="row" className="team-cell watch-name">
                    <span>{row.name}</span>
                    <span className="watch-rule">{row.rule}</span>
                    <span className="watch-detail">{row.detail(w)}</span>
                  </th>
                  <td>{fmtInt.format(row.bets(w))}</td>
                  <td>{row.cell(w)}</td>
                  <td>{z == null ? "—" : z.toFixed(2)}</td>
                  {baseline && <td>{row.cell(baseline)}</td>}
                  {baseline && status && (
                    <td>
                      <span className={`status-pill status-${status.toLowerCase().replace(/\s+/g, "-")}`}>{status}</span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
