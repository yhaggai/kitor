import type { GameSummary } from "../types";

export type GameSortOrder = "default" | "release-newest" | "release-oldest";

export function sortGamesByRelease(games: GameSummary[], order: GameSortOrder): GameSummary[] {
  if (order === "default") return games;

  const direction = order === "release-newest" ? -1 : 1;
  return [...games].sort((a, b) => {
    if (!a.originalReleaseDate) return b.originalReleaseDate ? 1 : 0;
    if (!b.originalReleaseDate) return -1;
    return direction * a.originalReleaseDate.localeCompare(b.originalReleaseDate);
  });
}
