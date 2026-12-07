import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./build_download_packages";
import { validate } from "./build_patch_packages";

const json = (path: string) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

describe("Moomin package metadata", () => {
  test("keeps the reviewed Windows source, compatible files, and registry in sync", () => {
    const folder = "patches-workspace/moomin-midsummer-madness/he";
    const registry = json("kitor/patches/registry.json");
    const game = registry.games.find(
      (entry: { scummvm_id: string }) => entry.scummvm_id === "moomin-midsummer-madness"
    );
    const release = game.patches[0];
    const { manifest } = validate(join(ROOT, folder, "patch.windows.candidate.json"), "windows");
    expect(release.version).toBe(`${manifest.version}-download1`);
    expect(release.release_revision).toBe(manifest.release_revision + 1);
    expect(release.source_type).toBe("github");
    expect(
      release.download_url.startsWith("https://github.com/yhaggai/kitor/releases/download/")
    ).toBe(true);
    expect(release.checksum).toHaveLength(64);
    expect(game.behavior).not.toHaveProperty("bundled_resource");
    const expected = manifest.platforms.windows.files.map((file: Record<string, string>) => ({
      path: file.path,
      original_sha256: file.original_sha256,
      installed_sha256: file.installed_sha256,
    }));
    expect(json(`${folder}/compatibility.json`).files).toEqual(expected);
    expect(release.supported_builds[0].build_id).toBe("26887812");
    const database = manifest.platforms.windows.files[0].path;
    expect(game.behavior.detection.layouts[0].required_files).toContain(database);
    const catalog = "Summer/Adventure_UE5_Data/StreamingAssets/aa/catalog.bin";
    for (const edition of ["original", "patched"])
      expect(game.behavior.launch[edition].commands.windows.required_files).toContain(catalog);
    const product = json("kitor/src-tauri/data/steam_products.json").find(
      (item: { app_id: number }) => item.app_id === 4463520
    );
    expect(product.required_files).toContain(database);
    expect(product.cache_key).toContain("26887812");
    expect(json("kitor/patches/bundled-assets.json")).toEqual({});
    expect(
      json("kitor/patches/download-packages.json")["moomin-midsummer-madness"].windows.default
    ).toBe(`${folder}/patch.windows.candidate.json`);
  });
});
