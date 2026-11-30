import { notFound } from "next/navigation";
import SeasonPicker from "../components/SeasonPicker";
import { EVEN_BAND, fmtInt } from "../lib/format";
import { dataSeasonFor } from "../lib/markets";
import { loadTeamData } from "./stats";
import TeamsTable from "./TeamsTable";

// Rendered by /teams (latest season) and /teams/[season]. Caching is set on those routes.

export default async function TeamsView({ season }: { season?: number }) {
  const loaded = await loadTeamData(season);
  if (!loaded) notFound();
  const { context, teams, gamesGraded } = loaded;

  const tvYear = dataSeasonFor("tv", context.season);
  const attendanceYear = dataSeasonFor("attendance", context.season);
  const payrollYear = dataSeasonFor("payroll", context.season);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{context.season} season by team</div>
          <h1 className="page-title">Moneyline and totals by team</h1>
          <p className="page-sub">
            A flat $100 at the best price across books: backing each team to win every game, and betting the over or
            the under in every game they played. {fmtInt.format(gamesGraded)} graded games, postseason included.
          </p>
          <p className="page-sub">
            Tiers can be based on <strong>TV market</strong>, the{" "}
            <a href="https://www.sportsmediawatch.com/nba-market-size-nfl-mlb-nhl-nielsen-ratings/" target="_blank" rel="noopener noreferrer">
              Nielsen ranking
            </a>{" "}
            ({tvYear}–{String(tvYear + 1).slice(2)}; top 10 large, 11–20 medium, 21+ small; Toronto counts as large,
            the Athletics use Sacramento), <strong>attendance</strong> (
            <a href={`https://www.espn.com/mlb/attendance/_/year/${attendanceYear}`} target="_blank" rel="noopener noreferrer">
              {attendanceYear} average home attendance
            </a>
            ), or <strong>payroll</strong> (
            <a href={`https://www.spotrac.com/mlb/payroll/_/year/${payrollYear}/`} target="_blank" rel="noopener noreferrer">
              {payrollYear} total payroll
            </a>
            ). Attendance and payroll are split into thirds.
          </p>
        </div>
        <SeasonPicker context={context} basePath="/teams" />
        <div className="legend" aria-label="Legend">
          <span><span className="swatch" style={{ background: "var(--gain-bar)" }} />▲ Profitable</span>
          <span><span className="swatch" style={{ background: "var(--loss-bar)" }} />▼ Losing</span>
          <span><span className="swatch" style={{ background: "var(--ink-3)" }} />● Within ±{EVEN_BAND}%</span>
        </div>
      </div>

      {teams.length === 0 ? (
        <div className="panel state state-empty">
          <strong>No graded games yet</strong>
          <span>Team stats appear once games have both odds and final scores.</span>
        </div>
      ) : (
        <TeamsTable teams={teams} season={context.season} />
      )}
    </main>
  );
}
