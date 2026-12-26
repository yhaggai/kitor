import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GameId } from "../../packages/registry/src/index";
import {
  buildAll,
  buildDownload,
  compatibilityDownloads,
  digest,
  ROOT,
} from "./build_download_packages";
import { parseJson } from "./check_translation_pr";

const readSource = (path: string) => readFileSync(join(ROOT, path), "utf8");

describe("download packages", () => {
  test("rejects duplicate registry fields and keeps patches out of the desktop bundle", () => {
    const registry = parseJson(readSource("kitor/patches/registry.json"));
    expect(JSON.parse(readSource("kitor/patches/bundled-assets.json"))).toEqual({});
    for (const path of [
      "kitor/src-tauri/build.rs",
      "kitor/src-tauri/src/services/package_source.rs",
    ]) {
      const source = readSource(path);
      expect(source).not.toContain("include_bytes!");
      expect(source).not.toContain("embedded_assets(");
    }
    const config = JSON.parse(readSource("kitor/src-tauri/tauri.conf.json"));
    expect(JSON.stringify(config.bundle?.resources ?? [])).not.toContain("patches-workspace");
    for (const game of registry.games) {
      expect(game.behavior).not.toHaveProperty("bundled_resource");
      expect(game.behavior).not.toHaveProperty("bundled");
      for (const patch of game.patches) {
        expect(patch.source_type).not.toBe("bundled");
        if (patch.source_type === "local-preview") {
          expect(patch.publish).toBe(false);
          expect(patch.download_url).toMatch(/^local-preview:\/\/[a-z0-9-]+$/);
          expect(patch.checksum).toMatch(/^[a-f0-9]{64}$/);
        } else {
          expect(patch.download_url).toStartWith("https://");
        }
      }
    }
  });

  test("retains the Python builder's exact ZIP bytes and catalog metadata", () => {
    const directory = mkdtempSync(join(tmpdir(), "kitor-download-test-"));
    try {
      const registry = JSON.parse(readFileSync(join(ROOT, "kitor/patches/registry.json"), "utf8"));
      const index = JSON.parse(
        readFileSync(join(ROOT, "kitor/patches/download-packages.json"), "utf8")
      );
      const game = registry.games.find(
        (entry: { scummvm_id: string }) => entry.scummvm_id === GameId.SpaceQuest4
      );
      const patch = game.patches.find((entry: { language: string }) => entry.language === "he");
      const [path, metadata] = buildDownload(game, patch, index.sq4, directory);
      expect(digest(readFileSync(path))).toBe(
        "a5e10bb26e0e2bfa0a6d10650c4478c774c3d253843b90b582195eaed84489fb"
      );
      expect(metadata).toMatchObject({
        checksum: patch.checksum,
        file_size: patch.file_size,
        download_url: patch.download_url,
      });
      expect(() => buildDownload(game, patch, {}, directory)).toThrow("Download platforms differ");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("builds only selected game downloads and skips unrelated compatibility archives", () => {
    const directory = mkdtempSync(join(tmpdir(), "kitor-download-scope-test-"));
    try {
      const selected = new Set([GameId.SpaceQuest4]);
      const results = buildAll(directory, false, selected);
      expect(results.map(([, game]) => game.scummvm_id)).toEqual([GameId.SpaceQuest4]);
      expect(compatibilityDownloads(directory, selected)).toEqual([]);
      expect(readdirSync(directory)).toEqual([results[0][2].filename]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("copies compatibility ZIPs without changing their pinned bytes", () => {
    const directory = mkdtempSync(join(tmpdir(), "kitor-download-test-"));
    try {
      for (const [path, entry] of compatibilityDownloads(directory)) {
        expect(digest(readFileSync(path))).toBe(entry.checksum);
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
