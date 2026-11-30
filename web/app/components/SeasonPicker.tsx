"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import type { SeasonContext } from "../lib/seasons";

/**
 * Season dropdown for a season-aware page. Picking a season navigates to it: the latest season
 * lives at the base path (e.g. /dashboard), older ones at /dashboard/2026. Seasons come from the
 * data, so a new year appears on its own once it has graded games.
 */
export default function SeasonPicker({ context, basePath }: { context: SeasonContext; basePath: string }) {
  const router = useRouter();
  const id = useId();
  const latest = context.seasons.at(-1);
  const hrefFor = (y: number) => (y === latest ? basePath : `${basePath}/${y}`);

  return (
    <div className="select-field season-picker">
      <label htmlFor={id} className="control-label">Season</label>
      <div className="select-wrap">
        <select
          id={id}
          value={context.season}
          onChange={(e) => router.push(hrefFor(Number(e.target.value)))}
        >
          {[...context.seasons].reverse().map((y) => (
            <option key={y} value={y}>
              {y}
              {y === latest ? " (latest)" : ""}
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
