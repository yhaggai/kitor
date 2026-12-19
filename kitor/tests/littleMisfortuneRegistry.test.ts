import { expect, test } from "bun:test";
import { validateRegistry } from "@kitor/registry/schema";
import provenance from "../../patches-workspace/little-misfortune/he/provenance.json";
import registry from "../patches/registry.json";
import products from "../src-tauri/data/steam_products.json";

test("little misfortune has direct native Steam downloads on both supported platforms", () => {
  const game = validateRegistry(registry).games.find(
    (entry) => entry.scummvm_id === "little-misfortune"
  );
  expect(game).toBeDefined();
  if (!game) throw new Error("missing game");
  for (const platform of ["osx", "windows"] as const) {
    const expected = provenance.supported_builds.find((build) => build.platform === platform);
    const product = products.find(
      (p) =>
        p.app_id === game.steam_app_id &&
        (platform === "osx" ? !("platform" in p) : "platform" in p && p.platform === "windows")
    );
    expect(product).toMatchObject({
      depot_id: Number(expected?.depot_id),
      importer: "layout",
      copy_depot: true,
      games: [{ id: game.scummvm_id }],
    });
    const launch = game.behavior?.launch?.original?.commands?.[platform];
    expect(launch).toBeDefined();
    if (!product || !launch) throw new Error("missing Steam recipe or launch configuration");
    const prefix = platform === "osx" ? "Little Misfortune.app/" : "";
    expect(product.required_files).toEqual(
      expect.arrayContaining([
        prefix + launch.program,
        ...(launch.required_files ?? []).map((path) => prefix + path),
      ])
    );
    if (platform === "osx") {
      expect(product).toMatchObject({ executable_paths: [prefix + launch.program] });
    }
  }
});

test("every recently added Steam game has one recipe for each supported desktop platform", () => {
  const games = validateRegistry(registry).games.filter(
    (game) => (game.added_on ?? "") >= "2026-12-12" && game.steam_app_id !== undefined
  );
  expect(games.length).toBeGreaterThanOrEqual(12);
  for (const game of games) {
    for (const platform of ["osx", "windows"] as const) {
      if (!game.platforms?.[platform]) continue;
      const matches = products.filter((product) => {
        const selector = "platform" in product ? product.platform : "mac";
        return (
          product.app_id === game.steam_app_id &&
          product.games.some((entry) => entry.id === game.scummvm_id) &&
          (selector === "desktop" || selector === (platform === "osx" ? "mac" : "windows"))
        );
      });
      expect(matches, game.scummvm_id + " " + platform).toHaveLength(1);
      for (const build of game.patches.flatMap((patch) => patch.supported_builds ?? [])) {
        if (build.store === "steam" && build.platform === platform && build.depot_id) {
          expect(matches[0].depot_id).toBe(Number(build.depot_id));
        }
      }
    }
  }
  for (const [id, depot] of [
    ["a-short-hike", 1055542],
    ["mutazione", 1080752],
    ["broken-sword-reforged", 2544112],
  ] as const) {
    const game = games.find((entry) => entry.scummvm_id === id);
    expect(game?.behavior?.launch?.original?.commands?.osx).toBeDefined();
    expect(products.find((p) => p.games.some((g) => g.id === id))).toMatchObject({
      depot_id: depot,
      importer: "layout",
    });
    if (id !== "mutazione") expect(game?.discover_without_patch).toBe(true);
  }
});
