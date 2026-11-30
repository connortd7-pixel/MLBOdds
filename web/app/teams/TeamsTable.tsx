"use client";

import { useId, useMemo, useState } from "react";
import {
  fmtInt,
  formatPnL,
  formatRecord,
  formatRoi,
  roi,
  TONE_ICON,
  toneOf,
  winRate,
  type BetStats,
} from "../lib/format";
import { dataSeasonFor, MARKET_TIERS, TIER_BASES, teamTier, type MarketTier, type TierBasis } from "../lib/markets";
import type { Split, SplitStats, TeamRow } from "./stats";

type SortKey = "team" | "market" | "games" | "mlRecord" | "mlRoi" | "mlPnl" | "ouRecord" | "overRoi" | "underRoi";

type TierFilter = "all" | MarketTier;

const SPLITS: { value: Split; label: string }[] = [
  { value: "all", label: "All games" },
  { value: "home", label: "Home games" },
  { value: "away", label: "Away games" },
];

const BASIS_OPTIONS = TIER_BASES.map((b) => ({ value: b.value, label: b.label }));

const TIER_ORDER: Record<MarketTier, number> = { large: 0, medium: 1, small: 2 };

const COLUMNS: { key: SortKey; label: string; group?: string; title?: string }[] = [
  { key: "team", label: "Team" },
  { key: "market", label: "Tier", title: "Tier and the value it's based on" },
  { key: "games", label: "Games" },
  { key: "mlRecord", label: "Record", group: "ml", title: "Team's win–loss record in graded games" },
  { key: "mlRoi", label: "ROI", group: "ml", title: "Return on $100 bets on this team to win" },
  { key: "mlPnl", label: "P&L", group: "ml" },
  { key: "ouRecord", label: "O–U–P", group: "ou", title: "Games that went over, under, or pushed" },
  { key: "overRoi", label: "Over ROI", group: "ou" },
  { key: "underRoi", label: "Under ROI", group: "ou" },
];

function Roi({ stats }: { stats: BetStats }) {
  if (stats.wins + stats.losses + stats.pushes === 0) return <span className="tone-even">—</span>;
  const value = roi(stats);
  const tone = toneOf(value);
  return (
    <span className={`roi-cell tone-${tone}`}>
      <span aria-hidden="true">{TONE_ICON[tone]}</span> {formatRoi(value)}
    </span>
  );
}

function addStats(into: BetStats, s: BetStats) {
  into.wins += s.wins;
  into.losses += s.losses;
  into.pushes += s.pushes;
  into.pnl += s.pnl;
}

function sumSplits(list: SplitStats[]): SplitStats {
  const total: SplitStats = {
    games: 0,
    ml: { wins: 0, losses: 0, pushes: 0, pnl: 0 },
    over: { wins: 0, losses: 0, pushes: 0, pnl: 0 },
    under: { wins: 0, losses: 0, pushes: 0, pnl: 0 },
  };
  for (const s of list) {
    total.games += s.games;
    addStats(total.ml, s.ml);
    addStats(total.over, s.over);
    addStats(total.under, s.under);
  }
  return total;
}

function StatCells({ s }: { s: SplitStats }) {
  const mlBets = s.ml.wins + s.ml.losses + s.ml.pushes;
  return (
    <>
      <td className="col-ml">{formatRecord(s.ml.wins, s.ml.losses)}</td>
      <td className="col-ml"><Roi stats={s.ml} /></td>
      <td className="col-ml">{mlBets === 0 ? "—" : formatPnL(s.ml.pnl)}</td>
      <td className="col-ou">{formatRecord(s.over.wins, s.over.losses, s.over.pushes)}</td>
      <td className="col-ou"><Roi stats={s.over} /></td>
      <td className="col-ou"><Roi stats={s.under} /></td>
    </>
  );
}

function GroupHeader() {
  return (
    <tr className="group-row">
      <th className="sticky-col" />
      <th />
      <th />
      <th colSpan={3} scope="colgroup">Moneyline · betting this team</th>
      <th colSpan={3} scope="colgroup">Totals · this team&apos;s games</th>
    </tr>
  );
}

/** Labeled native dropdown: the OS picker on phones, keyboard and screen-reader friendly everywhere. */
function SelectControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="select-field">
      <label htmlFor={id} className="control-label">{label}</label>
      <div className="select-wrap">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg className="select-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

export default function TeamsTable({ teams, season }: { teams: TeamRow[]; season: number }) {
  const [split, setSplit] = useState<Split>("all");
  const [basis, setBasis] = useState<TierBasis>("tv");
  const [tier, setTier] = useState<TierFilter>("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "mlRoi", desc: true });

  const basisInfo = TIER_BASES.find((b) => b.value === basis)!;
  const dataSeason = dataSeasonFor(basis, season);
  const tierFilters: { value: TierFilter; label: string }[] = [
    { value: "all", label: "All tiers" },
    ...MARKET_TIERS.map((t) => ({ value: t.value, label: basisInfo.tierLabels[t.value] })),
  ];

  const tierRows = useMemo(() => {
    const info = TIER_BASES.find((b) => b.value === basis)!;
    return MARKET_TIERS.map((t) => {
      const members = teams.filter((row) => teamTier(basis, row.team, season)?.tier === t.value);
      return {
        value: t.value,
        label: info.tierLabels[t.value],
        rule: info.rules[t.value],
        teamCount: members.length,
        stats: sumSplits(members.map((m) => m[split])),
      };
    });
  }, [teams, split, basis, season]);

  const rows = useMemo(() => {
    const value = (t: TeamRow): number | string => {
      const s = t[split];
      const m = teamTier(basis, t.team, season);
      switch (sort.key) {
        case "team": return t.team;
        // Biggest tier first, then by the basis's own rank within the tier
        case "market": return m ? TIER_ORDER[m.tier] * 1000 + m.order : 9999;
        case "games": return s.games;
        case "mlRecord": return winRate(s.ml);
        case "mlRoi": return roi(s.ml);
        case "mlPnl": return s.ml.pnl;
        case "ouRecord": return winRate(s.over);
        case "overRoi": return roi(s.over);
        case "underRoi": return roi(s.under);
      }
    };
    return teams
      .filter((t) => tier === "all" || teamTier(basis, t.team, season)?.tier === tier)
      .sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
        return (sort.desc ? -cmp : cmp) || a.team.localeCompare(b.team);
      });
  }, [teams, split, tier, sort, basis, season]);

  // Text and market columns read naturally ascending; numbers default to highest first
  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "team" && key !== "market" }));

  return (
    <>
      <div className="table-controls">
        <SelectControl label="Games" options={SPLITS} value={split} onChange={setSplit} />
        <SelectControl label="Tier by" options={BASIS_OPTIONS} value={basis} onChange={setBasis} />
        <SelectControl label="Show" options={tierFilters} value={tier} onChange={setTier} />
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{basisInfo.heading}</h2>
          <span className="section-meta">{basisInfo.summary(dataSeason)}</span>
        </div>
        {dataSeason !== season && (
          <p className="data-note" role="note">
            {season} {basisInfo.label.toLowerCase()} data hasn&apos;t been added yet, so these tiers use {dataSeason}.
          </p>
        )}
        <div className="panel table-wrap">
          <table className="data-table num">
            <thead>
              <GroupHeader />
              <tr>
                <th scope="col" className="sticky-col">Tier</th>
                <th scope="col">Teams</th>
                <th scope="col" title="Team-games: a game between two teams in the same tier counts twice">Games</th>
                <th scope="col" className="col-ml">Record</th>
                <th scope="col" className="col-ml">ROI</th>
                <th scope="col" className="col-ml">P&amp;L</th>
                <th scope="col" className="col-ou">O–U–P</th>
                <th scope="col" className="col-ou">Over ROI</th>
                <th scope="col" className="col-ou">Under ROI</th>
              </tr>
            </thead>
            <tbody>
              {tierRows.map((t) => (
                <tr key={t.value} className={tier !== "all" && tier !== t.value ? "dimmed" : undefined}>
                  <th scope="row" className="team-cell">
                    <span className={`tier-badge tier-${t.value}`}>{t.label}</span>
                    <span className="tier-rule">{t.rule}</span>
                  </th>
                  <td>{t.teamCount}</td>
                  <td>{fmtInt.format(t.stats.games)}</td>
                  <StatCells s={t.stats} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-note-sm">
          Each tier adds up its teams&apos; rows, so a game between two teams in the same tier counts once for each.
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Teams</h2>
          <span className="section-meta">{rows.length} teams · click a column to sort</span>
        </div>
        <div className="panel table-wrap">
          <table className="data-table num">
            <thead>
              <GroupHeader />
              <tr>
                {COLUMNS.map((c) => {
                  const active = sort.key === c.key;
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      className={c.group ? `col-${c.group}` : c.key === "team" ? "sticky-col" : undefined}
                      aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}
                    >
                      <button type="button" onClick={() => onSort(c.key)} title={c.title}>
                        {c.label}
                        <span className="sort-arrow" aria-hidden="true">{active ? (sort.desc ? "↓" : "↑") : ""}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const s = t[split];
                const m = teamTier(basis, t.team, season);
                return (
                  <tr key={t.team}>
                    <th scope="row" className="team-cell">{t.team}</th>
                    <td title={m?.title}>
                      {m ? (
                        <>
                          <span className={`tier-badge tier-${m.tier}`}>{basisInfo.tierLabels[m.tier]}</span>
                          <span className="tier-rank">{m.detail}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{fmtInt.format(s.games)}</td>
                    <StatCells s={s} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
