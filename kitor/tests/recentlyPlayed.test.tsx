import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { setAppLanguage } from "../../packages/ui/src/i18n";
import { CollectionView, matchingRecentGames } from "../../packages/ui/src/views/CollectionView";
import { recentlyPlayed } from "../src/lib/recentlyPlayed";
import type { Game, PatchWithStatus } from "../src/store/store";

test("discovery shows played games newest first, once per game, above Hot Kitor", () => {
  setAppLanguage("en");
  const games = [
    { id: 1, last_played: "2026-12-01 12:00:00" },
    { id: 2, last_played: "2026-12-01 12:00:00.123456789" },
    { id: 3 },
  ] as Game[];
  const patches = [1, 2, 3].map((id) => ({
    game_id: id,
    scummvm_id: String(id),
    game_title: String(id),
    language: "he",
    version: "1",
  })) as PatchWithStatus[];
  patches.push({ ...patches[1], version: "2", patch_installed: true });
  const recent = recentlyPlayed(games, patches, Date.parse("2026-12-02T00:00:00Z"));
  expect(recent.map((game) => game.id)).toEqual(["2:he:2", "1:he:1"]);
  const render = (recentGames: typeof recent) =>
    renderToStaticMarkup(
      <CollectionView
        collection="discovery"
        games={[{ ...recent[0], tags: ["hot-kitor"] }]}
        recentGames={recentGames}
        onOpen={() => {}}
      />
    );
  expect(render([])).not.toContain("Recently Played");
  expect(render(recent)).toMatch(/Recently Played.*Hot Kitor/s);
});

test("a month-old play drops out even when it is the only recorded game", () => {
  const games = [{ id: 207, last_played: "2026-11-27 08:53:38.175162000" }] as Game[];
  const patches = [
    { game_id: 207, scummvm_id: "sq6", game_title: "Space Quest 6" },
  ] as PatchWithStatus[];
  expect(recentlyPlayed(games, patches, Date.parse("2026-12-26T23:00:00Z"))).toEqual([]);
});

test("recent games follow installed and available matches without losing play order", () => {
  const recent = [
    { id: "new", status: "ready" },
    { id: "middle", status: "available" },
    { id: "old", status: "ready" },
  ] as Parameters<typeof matchingRecentGames>[0];
  const catalog = [...recent].reverse();
  for (const status of ["ready", "available"]) {
    const matches = catalog.filter((game) => game.status === status);
    expect(matchingRecentGames(recent, matches)).toEqual(
      recent.filter((game) => game.status === status)
    );
  }
  expect(matchingRecentGames(recent, [])).toEqual([]);
});
