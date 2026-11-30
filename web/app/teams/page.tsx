import { EVEN_BAND, fmtInt } from "../lib/format";
import { loadTeamData } from "./stats";
import TeamsTable from "./TeamsTable";

// Same caching as the dashboard: prerendered, refreshed at most hourly, last good page kept on failure.
export const revalidate = 3600;

export const metadata = { title: "Teams · Linewatch" };

export default async function TeamsPage() {
  const { teams, gamesGraded } = await loadTeamData();

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">By team</div>
          <h1 className="page-title">Moneyline and totals by team</h1>
          <p className="page-sub">
            A flat $100 at the best price across books: backing each team to win every game, and betting the over or
            the under in every game they played. {fmtInt.format(gamesGraded)} graded games, postseason included.
          </p>
          <p className="page-sub">
            Market size follows the{" "}
            <a href="https://www.sportsmediawatch.com/nba-market-size-nfl-mlb-nhl-nielsen-ratings/" target="_blank" rel="noopener noreferrer">
              Nielsen TV market ranking
            </a>{" "}
            (2026–27): top 10 is large, 11–20 medium, 21+ small. Toronto isn&apos;t measured by Nielsen and counts as
            large; the Athletics are ranked by their current Sacramento market.
          </p>
        </div>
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
        <TeamsTable teams={teams} />
      )}
    </main>
  );
}
