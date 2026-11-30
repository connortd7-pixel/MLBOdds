import { notFound } from "next/navigation";
import { parseSeasonParam } from "../../lib/seasons";
import DashboardView from "../DashboardView";

// A specific season, e.g. /dashboard/2026. No paths are built ahead of time: each season renders on
// its first visit and is then cached and refreshed hourly like /dashboard. Seasons without graded
// games 404.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export default async function DashboardSeasonPage({ params }: { params: Promise<{ season: string }> }) {
  const season = parseSeasonParam((await params).season);
  if (season == null) notFound();
  return <DashboardView season={season} />;
}
