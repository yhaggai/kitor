import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GameId, isGameId } from "../../packages/registry/src/index";
import {
  classify,
  DOWNLOAD_INDEX,
  PATCH_INPUTS,
  pathsMatch,
  REGISTRY,
  WINDOWS_DECODER,
} from "./check_pr_scope";

const route = (
  paths: string[],
  translationOnly = false,
  before: unknown = {},
  after: unknown = {}
) =>
  classify({
    paths,
    translationOnly,
    base: "base",
    readRevision: (revision) => JSON.stringify(revision === "base" ? before : after),
  });

describe("PR scope", () => {
  test("game enum covers every registry and patch workspace game", () => {
    const root = resolve(import.meta.dir, "../..");
    const registry = JSON.parse(readFileSync(resolve(root, REGISTRY), "utf8")) as {
      games: { scummvm_id: string }[];
    };
    const workspaceGames = readdirSync(resolve(root, "patches-workspace"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name);
    const plans = Object.keys(JSON.parse(readFileSync(resolve(root, DOWNLOAD_INDEX), "utf8")));
    const r2 = JSON.parse(readFileSync(resolve(root, PATCH_INPUTS), "utf8")) as {
      assets: { destination: string }[];
    };
    const r2Games = r2.assets
      .filter((asset) => asset.destination.startsWith("patches-workspace/"))
      .map((asset) => asset.destination.split("/")[1]);
    const owned = JSON.parse(
      readFileSync(resolve(root, "patches-workspace/owned-catalog.json"), "utf8")
    ) as { entries: { game_id: string }[] };
    const expected = new Set([
      ...registry.games.map((game) => game.scummvm_id),
      ...workspaceGames,
      ...plans,
      ...r2Games,
      ...owned.entries.map((entry) => entry.game_id),
    ]);
    expect([...new Set(Object.values(GameId))].sort()).toEqual([...expected].sort());
    expect(Object.values(GameId)).toHaveLength(expected.size);
    expect(isGameId("moomin")).toBe(false);
  });

  test("unregistered game changes fall back to full validation", () => {
    expect(route(["patches-workspace/new-game/he/patch.json"]).package_games).toBe("*");
  });

  test("translation-only changes retain package scope", () => {
    expect(route([`patches-workspace/${GameId.Moomin}/he/catalog.csv`], true)).toEqual({
      translation_only: true,
      installers: false,
      packages: true,
      workflow_or_docs_only: false,
      package_games: GameId.Moomin,
    });
  });

  test("frontend changes route installers", () => {
    expect(route(["kitor/src/App.tsx"])).toEqual({
      translation_only: false,
      installers: true,
      packages: false,
      workflow_or_docs_only: false,
      package_games: "*",
    });
  });

  test("backend changes route both builds", () => {
    expect(route(["kitor/src-tauri/src/lib.rs"])).toMatchObject({
      installers: true,
      packages: true,
      package_games: "*",
    });
  });

  test("downloadable patch changes route packages only", () => {
    for (const path of [
      `patches-workspace/${GameId.Moomin}/he/deleted.bin`,
      `patches-workspace/${GameId.Moomin}/he/native/rtl/helper/Art.cs`,
    ])
      expect(route([path])).toMatchObject({ installers: false, packages: true });
    for (const [path, document] of [
      [REGISTRY, { games: [] }],
      [DOWNLOAD_INDEX, {}],
    ] as const) {
      expect(route([path], false, document, document)).toMatchObject({
        installers: false,
        packages: true,
      });
    }
  });

  test("app patch tables and direct decoder changes route both builds", () => {
    for (const path of [
      "kitor/patches/bundled-assets.json",
      "kitor/patches/compat-downloads.json",
      "kitor/patches/package-compatibility.json",
      WINDOWS_DECODER,
    ]) {
      expect(route([path])).toMatchObject({ installers: true, packages: true, package_games: "*" });
    }
  });

  const assets = (...entries: [string, string][]) => ({
    assets: entries.map(([destination, sha256]) => ({ destination, sha256 })),
  });

  test("R2 manifest routes installers only if decoder bytes change", () => {
    const before = assets(
      [WINDOWS_DECODER, "a"],
      [`patches-workspace/${GameId.Moomin}/he/patch.bin`, "x"]
    );
    expect(
      route(
        [PATCH_INPUTS],
        false,
        before,
        assets([WINDOWS_DECODER, "a"], [`patches-workspace/${GameId.Moomin}/he/patch.bin`, "y"])
      )
    ).toMatchObject({ installers: false, packages: true, package_games: GameId.Moomin });
    expect(
      route(
        [PATCH_INPUTS],
        false,
        before,
        assets([WINDOWS_DECODER, "b"], [`patches-workspace/${GameId.Moomin}/he/patch.bin`, "x"])
      )
    ).toMatchObject({ installers: true, packages: true, package_games: "*" });
  });

  test("selects affected game paths and retains full scope for shared changes", () => {
    expect(
      route([
        ".gitignore",
        `patches-workspace/${GameId.Moomin}/he/native/rtl/helper/Art.cs`,
        `patches-workspace/${GameId.Undertale}/he/patch.json`,
      ]).package_games
    ).toBe([GameId.Moomin, GameId.Undertale].join(","));
    for (const shared of [
      "kitor/tools/build_download_packages.ts",
      "kitor/src-tauri/src/lib.rs",
      "bun.lock",
      WINDOWS_DECODER,
    ]) {
      expect(
        route([`patches-workspace/${GameId.Moomin}/he/patch.json`, shared]).package_games
      ).toBe("*");
    }
  });

  test("selects games whose R2 assets are updated or removed", () => {
    const before = assets(
      [`patches-workspace/${GameId.Moomin}/he/old.png`, "old"],
      [`patches-workspace/${GameId.Undertale}/he/unchanged.png`, "same"]
    );
    const after = assets(
      [`patches-workspace/${GameId.Moomin}/he/new.png`, "new"],
      [`patches-workspace/${GameId.Undertale}/he/unchanged.png`, "same"]
    );
    expect(route([PATCH_INPUTS], false, before, after).package_games).toBe(GameId.Moomin);
  });

  test("selects games from registry and download plan changes", () => {
    expect(
      route(
        [REGISTRY],
        false,
        {
          games: [
            { scummvm_id: GameId.Moomin, patches: [] },
            { scummvm_id: GameId.Undertale, patches: [] },
          ],
        },
        {
          games: [
            { scummvm_id: GameId.Moomin, patches: [{ version: "2" }] },
            { scummvm_id: GameId.Undertale, patches: [] },
          ],
        }
      ).package_games
    ).toBe(GameId.Moomin);
    expect(
      route(
        [DOWNLOAD_INDEX],
        false,
        {},
        {
          [GameId.Moomin]: {
            windows: { default: `patches-workspace/${GameId.Owlboy}/he/patch.json` },
          },
        }
      ).package_games
    ).toBe([GameId.Moomin, GameId.Owlboy].sort().join(","));
  });

  test("unrelated docs do not route builds", () => {
    expect(route(["README.md"])).toMatchObject({ installers: false, packages: false });
  });

  test("recognizes workflow and markdown-only changes", () => {
    expect(route(["docs/README.md", ".github/workflows/check.yaml"]).workflow_or_docs_only).toBe(
      true
    );
  });

  test("empty and mixed changes are not workflow or docs only", () => {
    expect(route([]).workflow_or_docs_only).toBe(false);
    expect(route([".github/workflows/check.yml", "kitor/src/App.tsx"]).workflow_or_docs_only).toBe(
      false
    );
  });

  test("mixed changes cannot skip build checks", () => {
    expect(
      route([`patches-workspace/${GameId.Moomin}/he/catalog.csv`, "kitor/src/App.tsx"])
    ).toMatchObject({
      translation_only: false,
      installers: true,
      packages: true,
    });
  });

  test("scope infrastructure routes both builds", () => {
    for (const path of [
      ".github/workflows/classify-translation-pr.yml",
      "kitor/tools/check_translation_pr.ts",
      "kitor/tools/check_pr_scope.ts",
      "kitor/tools/check_pr_scope.test.ts",
      "packages/registry/src/index.ts",
    ]) {
      expect(route([path])).toMatchObject({ installers: true, packages: true, package_games: "*" });
    }
  });

  test("globs respect directory boundaries", () => {
    expect(pathsMatch(["kitor/tsconfig.app.json"], ["kitor/tsconfig*.json"])).toBe(true);
    expect(pathsMatch(["kitor/tsconfig/nested.json"], ["kitor/tsconfig*.json"])).toBe(false);
    expect(pathsMatch(["kitor/src/deep/file.ts"], ["kitor/src/**"])).toBe(true);
  });
});
