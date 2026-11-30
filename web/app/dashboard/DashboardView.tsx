import { notFound } from "next/navigation";
import SeasonPicker from "../components/SeasonPicker";
import { booksForSeason } from "../lib/books";
import { EVEN_BAND, fmtInt, formatPnL, formatRoi, TONE_ICON, TONE_TEXT, toneOf } from "../lib/format";
import { loadDashboardData, roi, winRate, type AllStats, type BetStats } from "./stats";
import WatchlistSection from "./WatchlistSection";

// Rendered by /dashboard (latest season) and /dashboard/[season]. Caching is set on those routes.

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

function SummaryMarket({ title, stats, label }: { title: string; stats: BetStats; label: string }) {
  const r = roi(stats);
  const tone = toneOf(r);
  return (
    <div className="summary-item">
      <div className="summary-label">{title}</div>
      <div className={`summary-value num tone-${tone}`}>
        {TONE_ICON[tone]} {formatRoi(r)}
      </div>
      <div className="summary-detail">{label}</div>
    </div>
  );
}

export default async function DashboardView({ season }: { season?: number }) {
  const loaded = await loadDashboardData(season);
  if (!loaded) notFound();
  const { context, data } = loaded;
  const refreshed = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    timeZoneName: "short",
  });

  const header = (
    <div className="page-head">
      <div>
        <div className="eyebrow">{context.season} season performance</div>
        <h1 className="page-title">What if you bet every game?</h1>
        <p className="page-sub">
          {`A flat $100 on each side of every graded game, always at the best price across ${booksForSeason(context.season)}. ` +
            `Updated hourly; last refreshed ${refreshed}.`}
        </p>
      </div>
      <SeasonPicker context={context} basePath="/dashboard" />
      <div className="legend" aria-label="Legend">
        <span><span className="swatch" style={{ background: "var(--gain-bar)" }} />▲ Profitable</span>
        <span><span className="swatch" style={{ background: "var(--loss-bar)" }} />▼ Losing</span>
        <span><span className="swatch" style={{ background: "var(--ink-3)" }} />● Within ±{EVEN_BAND}%</span>
      </div>
    </div>
  );

  if (!data) {
    return (
      <main className="page">
        {header}
        <div className="panel state state-empty">
          <strong>No graded games yet</strong>
          <span>Stats appear once games have both odds and final scores.</span>
        </div>
      </main>
    );
  }

  const { stats, gamesGraded } = data;

  // Shared scale for every ROI bar so cards compare honestly; at least ±5%.
  const scale = Math.max(5, Math.ceil(Math.max(...Object.values(stats).map((s) => Math.abs(roi(s))))));

  const ranked = (Object.keys(stats) as MarketKey[])
    .filter((k) => stats[k].wins + stats[k].losses > 0)
    .sort((a, b) => roi(stats[b]) - roi(stats[a]));
  const bestKey = ranked[0];
  const worstKey = ranked[ranked.length - 1];

  return (
    <main className="page">
      {header}

      <div className="panel summary">
        <div className="summary-item">
          <div className="summary-label">Games graded</div>
          <div className="summary-value summary-hero num">{fmtInt.format(gamesGraded)}</div>
          <div className="summary-detail">Final scores with posted odds</div>
        </div>
        {bestKey && <SummaryMarket title="Best market" stats={stats[bestKey]} label={MARKET_LABEL[bestKey]} />}
        {worstKey && <SummaryMarket title="Worst market" stats={stats[worstKey]} label={MARKET_LABEL[worstKey]} />}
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

      <WatchlistSection season={context.season} watchlist={data.watchlist} />
    </main>
  );
}
