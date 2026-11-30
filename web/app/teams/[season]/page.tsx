import { notFound } from "next/navigation";
import { parseSeasonParam } from "../../lib/seasons";
import TeamsView from "../TeamsView";

// A specific season, e.g. /teams/2026. Rendered on first visit, then cached and refreshed hourly.
// Seasons without graded games 404.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ season: string }> }) {
  return { title: `Teams ${(await params).season} · Linewatch` };
}

export default async function TeamsSeasonPage({ params }: { params: Promise<{ season: string }> }) {
  const season = parseSeasonParam((await params).season);
  if (season == null) notFound();
  return <TeamsView season={season} />;
}
