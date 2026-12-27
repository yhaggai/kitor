import type { Game, PatchWithStatus } from "@/store/store";
import { patchSummary } from "./presentation";

export function recentlyPlayed(games: Game[], patches: PatchWithStatus[], now = Date.now()) {
  const cutoff = now - 14 * 24 * 60 * 60 * 1000;
  return games
    .filter(({ last_played }) => {
      if (!last_played) return false;
      // Kitor stores UTC without an offset and with submillisecond precision.
      const played = Date.parse(`${last_played.replace(" ", "T").slice(0, 23)}Z`);
      return played >= cutoff && played <= now;
    })
    .sort((a, b) => (b.last_played ?? "").localeCompare(a.last_played ?? ""))
    .flatMap((game) => {
      const editions = patches.filter((patch) => patch.game_id === game.id);
      const patch = editions.find((patch) => patch.patch_installed) ?? editions[0];
      return patch ? [patchSummary(patch)] : [];
    });
}
