"use client";

import { useMemo, useState } from "react";
import {
  fmtInt,
  formatPnL,
  formatRecord,
  formatRoi,
  roi,
  TONE_ICON,
  toneOf,
  winRate,
} from "../lib/format";
import type { Split, TeamRow } from "./stats";

type SortKey = "team" | "games" | "mlRecord" | "mlRoi" | "mlPnl" | "ouRecord" | "overRoi" | "underRoi";

const SPLITS: { value: Split; label: string }[] = [
  { value: "all", label: "All games" },
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
];

const COLUMNS: { key: SortKey; label: string; group?: string; title?: string }[] = [
  { key: "team", label: "Team" },
  { key: "games", label: "Games" },
  { key: "mlRecord", label: "Record", group: "ml", title: "Team's win–loss record in graded games" },
  { key: "mlRoi", label: "ROI", group: "ml", title: "Return on $100 bets on this team to win" },
  { key: "mlPnl", label: "P&L", group: "ml" },
  { key: "ouRecord", label: "O–U–P", group: "ou", title: "Games that went over, under, or pushed" },
  { key: "overRoi", label: "Over ROI", group: "ou" },
  { key: "underRoi", label: "Under ROI", group: "ou" },
];

function Roi({ value, bets }: { value: number; bets: number }) {
  if (bets === 0) return <span className="tone-even">—</span>;
  const tone = toneOf(value);
  return (
    <span className={`roi-cell tone-${tone}`}>
      <span aria-hidden="true">{TONE_ICON[tone]}</span> {formatRoi(value)}
    </span>
  );
}

export default function TeamsTable({ teams }: { teams: TeamRow[] }) {
  const [split, setSplit] = useState<Split>("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "mlRoi", desc: true });

  const rows = useMemo(() => {
    const value = (t: TeamRow): number | string => {
      const s = t[split];
      switch (sort.key) {
        case "team": return t.team;
        case "games": return s.games;
        case "mlRecord": return winRate(s.ml);
        case "mlRoi": return roi(s.ml);
        case "mlPnl": return s.ml.pnl;
        case "ouRecord": return winRate(s.over);
        case "overRoi": return roi(s.over);
        case "underRoi": return roi(s.under);
      }
    };
    return [...teams].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return (sort.desc ? -cmp : cmp) || a.team.localeCompare(b.team);
    });
  }, [teams, split, sort]);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "team" }));

  return (
    <>
      <div className="table-controls">
        <div className="segmented" role="group" aria-label="Games to include">
          {SPLITS.map((s) => (
            <button key={s.value} type="button" aria-pressed={split === s.value} onClick={() => setSplit(s.value)}>
              {s.label}
            </button>
          ))}
        </div>
        <span className="section-meta">Click a column to sort</span>
      </div>

      <div className="panel table-wrap">
        <table className="data-table num">
          <thead>
            <tr className="group-row">
              <th className="sticky-col" />
              <th />
              <th colSpan={3} scope="colgroup">Moneyline · betting this team</th>
              <th colSpan={3} scope="colgroup">Totals · this team&apos;s games</th>
            </tr>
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
              const mlBets = s.ml.wins + s.ml.losses + s.ml.pushes;
              const ouBets = s.over.wins + s.over.losses + s.over.pushes;
              return (
                <tr key={t.team}>
                  <th scope="row" className="team-cell">{t.team}</th>
                  <td>{fmtInt.format(s.games)}</td>
                  <td className="col-ml">{formatRecord(s.ml.wins, s.ml.losses)}</td>
                  <td className="col-ml"><Roi value={roi(s.ml)} bets={mlBets} /></td>
                  <td className="col-ml">{mlBets === 0 ? "—" : formatPnL(s.ml.pnl)}</td>
                  <td className="col-ou">{formatRecord(s.over.wins, s.over.losses, s.over.pushes)}</td>
                  <td className="col-ou"><Roi value={roi(s.over)} bets={ouBets} /></td>
                  <td className="col-ou"><Roi value={roi(s.under)} bets={ouBets} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
