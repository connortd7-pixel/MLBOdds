import TeamsView from "./TeamsView";

// Latest season. Same caching as the dashboard: prerendered, refreshed at most hourly, last good
// page kept on failure.
export const revalidate = 3600;

export const metadata = { title: "Teams · Linewatch" };

export default function TeamsPage() {
  return <TeamsView />;
}
