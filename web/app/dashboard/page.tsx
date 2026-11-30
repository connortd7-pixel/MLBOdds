import DashboardView from "./DashboardView";

// Latest season. Prerendered and served from cache; regenerated in the background at most once an
// hour. New results land once a day (10 AM ET), so an hour of staleness is the worst case. If a
// regeneration fails, the last good page keeps being served.
export const revalidate = 3600;

export default function DashboardPage() {
  return <DashboardView />;
}
