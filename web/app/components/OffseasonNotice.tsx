"use client";

import Link from "next/link";
import { daysUntil, formatCalendarDate, type SeasonStatus } from "../lib/mlbSeason";

type Offseason = Extract<SeasonStatus, { phase: "offseason" }>;

/** Shown on Today/Yesterday when there are no games because the season is over. */
export default function OffseasonNotice({ status }: { status: Offseason }) {
  const { lastSeason, lastSeasonEnd, nextSeason, openingDay, springStart } = status;
  const days = openingDay ? daysUntil(openingDay) : null;
  const springDays = springStart ? daysUntil(springStart) : null;

  return (
    <div className="panel offseason">
      <div className="offseason-main">
        <div className="eyebrow">Offseason</div>
        <h2 className="offseason-title">
          {openingDay
            ? `${nextSeason} Opening Day is ${formatCalendarDate(openingDay, { year: undefined })}`
            : `The ${lastSeason} season is over`}
        </h2>
        <p className="offseason-text">
          {lastSeasonEnd
            ? `The ${lastSeason} season ended ${formatCalendarDate(lastSeasonEnd, { weekday: undefined, year: undefined })}. `
            : ""}
          {openingDay
            ? `Odds return for Opening Day${days != null && days > 0 ? `, ${days} ${days === 1 ? "day" : "days"} away` : ""}.`
            : `Odds return when the ${nextSeason} schedule starts.`}
          {springStart && springDays != null && springDays > 0
            ? ` Spring training starts ${formatCalendarDate(springStart, { weekday: undefined, year: undefined })}.`
            : ""}
        </p>
      </div>
      <div className="offseason-links">
        <span className="offseason-links-label">Look back at {lastSeason}</span>
        <Link href="/dashboard" className="offseason-link">
          <strong>Dashboard</strong>
          <span>What if you bet every game?</span>
        </Link>
        <Link href="/teams" className="offseason-link">
          <strong>Teams</strong>
          <span>Moneyline and totals by team</span>
        </Link>
        <Link href="/dashboard#watchlist" className="offseason-link">
          <strong>Watchlist</strong>
          <span>Patterns to test in {nextSeason}</span>
        </Link>
      </div>
    </div>
  );
}
