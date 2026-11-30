import Link from "next/link";
import type { SeasonContext } from "../lib/seasons";

/**
 * Season links for a season-aware page. The latest season lives at the base path (e.g. /dashboard);
 * older seasons at /dashboard/2026. Seasons come from the data, so a new year appears on its own
 * once it has graded games.
 */
export default function SeasonPicker({ context, basePath }: { context: SeasonContext; basePath: string }) {
  const latest = context.seasons.at(-1);
  return (
    <nav className="season-picker" aria-label="Season">
      <span className="control-label">Season</span>
      <div className="segmented">
        {[...context.seasons].reverse().map((y) => (
          <Link
            key={y}
            href={y === latest ? basePath : `${basePath}/${y}`}
            aria-current={y === context.season ? "page" : undefined}
            prefetch={false}
          >
            {y}
          </Link>
        ))}
      </div>
    </nav>
  );
}
