import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRegistry } from "@kitor/registry/schema";
import manifest from "../../patches-workspace/open-roads/he/patch.windows.candidate.json";
import provenance from "../../patches-workspace/open-roads/he/provenance.json";
import catalogs from "../contribution-catalogs.json";
import plans from "../patches/download-packages.json";
import registry from "../patches/registry.json";
import products from "../src-tauri/data/steam_products.json";
import { buildDownload } from "../tools/build_download_packages";

const id = "open-roads";
const game = validateRegistry(registry).games.find((entry) => entry.scummvm_id === id);
if (!game) throw Error("Open Roads missing from registry");

test("Open Roads Steam import, detection and both launch profiles agree", () => {
  const product = products.find((p) => p.app_id === game.steam_app_id);
  expect(product).toMatchObject({
    app_id: 1497360,
    depot_id: 1497361,
    platform: "windows",
    copy_depot: true,
    importer: "layout",
    games: [{ id }],
  });
  const layouts = game.behavior?.detection?.layouts ?? [];
  expect(layouts).toHaveLength(2);
  expect(layouts[1]).toMatchObject({ ancestor: 1, selected_name: "OpenRoads_Data" });
  for (const layout of layouts) {
    expect(product?.required_files).toEqual(expect.arrayContaining(layout.required_files ?? []));
    for (const file of manifest.platforms.windows.files.filter((f) => f.operation === "modify")) {
      expect(layout.file_checks).toContainEqual({
        kind: "digest",
        path: file.path,
        algorithm: "sha256",
        values: [file.original_sha256, file.installed_sha256],
      });
    }
  }
  for (const profile of [game.behavior?.launch?.original, game.behavior?.launch?.patched]) {
    expect(profile?.commands?.windows).toMatchObject({
      program: "OpenRoads.exe",
      env: { SteamAppId: "1497360", SteamGameId: "1497360" },
    });
  }
});

test("Open Roads Hebrew beta uses the verified download and editable CSV", () => {
  expect(game.translation_beta).toBe(true);
  const patch = game.patches.find((p) => p.language === "he");
  expect(patch?.supported_builds).toContainEqual({
    store: "steam",
    platform: "windows",
    build_id: provenance.steam.build,
    depot_id: provenance.steam.depot,
    manifest_id: provenance.steam.manifest,
    evidence: "patches-workspace/open-roads/he/provenance.json",
  });
  expect(catalogs.find((c) => c.game === id)).toMatchObject({
    id,
    path: "patches-workspace/open-roads/he/translation-catalog.csv",
    editable: [2],
  });
  const dir = mkdtempSync(join(tmpdir(), "open-roads-download-"));
  try {
    const [, metadata] = buildDownload(game, patch, plans[id], dir);
    expect(patch).toMatchObject(metadata);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
