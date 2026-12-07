import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDownload, compatibilityDownloads, digest, ROOT } from "./build_download_packages";

describe("download packages", () => {
  test("retains the Python builder's exact ZIP bytes and catalog metadata", () => {
    const directory = mkdtempSync(join(tmpdir(), "kitor-download-test-"));
    try {
      const registry = JSON.parse(readFileSync(join(ROOT, "kitor/patches/registry.json"), "utf8"));
      const index = JSON.parse(
        readFileSync(join(ROOT, "kitor/patches/download-packages.json"), "utf8")
      );
      const game = registry.games.find(
        (entry: { scummvm_id: string }) => entry.scummvm_id === "sq4"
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
