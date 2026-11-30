import type { SeasonContext } from "../lib/seasons";
import {
  bestOf,
  initStats,
  isFinal,
  loadGamesResultsOdds,
  recordBet,
  recordPush,
  resolveSeason,
  type BetStats,
  type OddsRow,
} from "../dashboard/stats";

// Server-only. Same rules as the dashboard: a flat $100 at the best price across books.

export type SplitStats = {
  games: number;
  ml: BetStats; // backing this team to win
  over: BetStats; // the over in this team's games
  under: BetStats; // the under in this team's games
};

export type Split = "all" | "home" | "away";

export type TeamRow = { team: string } & Record<Split, SplitStats>;

function emptySplit(): SplitStats {
  return { games: 0, ml: initStats(), over: initStats(), under: initStats() };
}

/**
 * Per-team moneyline and over/under results for one season (omit `requested` for the latest).
 * Returns null for a season with no graded games. Throws on a Supabase error (see dashboard/stats.ts).
 */
export async function loadTeamData(
  requested?: number
): Promise<{ context: SeasonContext; teams: TeamRow[]; gamesGraded: number } | null> {
  const { games, results, odds } = await loadGamesResultsOdds();
  const resolved = resolveSeason(games, results, requested);
  if (!resolved) return null;
  const { context, seasonByGame } = resolved;

  const gameById = new Map(games.map((g) => [g.id, g]));
  const oddsMap = new Map<string, OddsRow[]>();
  for (const row of odds) {
    const list = oddsMap.get(row.game_id);
    if (list) list.push(row);
    else oddsMap.set(row.game_id, [row]);
  }

  const teams = new Map<string, TeamRow>();
  const teamRow = (team: string) => {
    let row = teams.get(team);
    if (!row) {
      row = { team, all: emptySplit(), home: emptySplit(), away: emptySplit() };
      teams.set(team, row);
    }
    return row;
  };

  let gamesGraded = 0;
  for (const result of results) {
    if (!isFinal(result) || seasonByGame.get(result.game_id) !== context.season) continue;
    const game = gameById.get(result.game_id);
    const rows = oddsMap.get(result.game_id);
    if (!game || !rows || rows.length === 0) continue;
    gamesGraded++;

    const { home_score, away_score } = result;
    const bestMlHome = bestOf(rows, "ml_home");
    const bestMlAway = bestOf(rows, "ml_away");
    const bestOverPrice = bestOf(rows, "total_over_price");
    const bestUnderPrice = bestOf(rows, "total_under_price");
    const totalLine = rows.find((r) => r.total_over != null)?.total_over ?? null;
    const totalMargin = totalLine == null ? null : home_score + away_score - totalLine;

    const sides = [
      { team: game.home_team, split: "home" as const, won: home_score > away_score, price: bestMlHome },
      { team: game.away_team, split: "away" as const, won: away_score > home_score, price: bestMlAway },
    ];

    for (const side of sides) {
      const row = teamRow(side.team);
      for (const s of [row.all, row[side.split]]) {
        s.games++;
        recordBet(s.ml, side.won, side.price);
        if (totalMargin === 0) {
          recordPush(s.over);
          recordPush(s.under);
        } else if (totalMargin != null) {
          recordBet(s.over, totalMargin > 0, bestOverPrice);
          recordBet(s.under, totalMargin < 0, bestUnderPrice);
        }
      }
    }
  }

  return { context, teams: [...teams.values()].sort((a, b) => a.team.localeCompare(b.team)), gamesGraded };
}
