import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { digest, ROOT } from "./build_download_packages";

test("Undertale publishes only regular Hebrew with verified platform payloads", () => {
  const base = join(ROOT, "patches-workspace/undertale");
  const registry = JSON.parse(readFileSync(join(ROOT, "kitor/patches/registry.json"), "utf8"));
  const game = registry.games.find((g: { scummvm_id: string }) => g.scummvm_id === "undertale");
  expect(game.patches.map((p: { language: string }) => p.language)).toEqual(["he"]);
  const patch = game.patches[0];
  const manifest = JSON.parse(readFileSync(join(base, "he/patch.json"), "utf8"));
  expect(manifest.language).toBe("he");
  expect(manifest.version).toBe(patch.version);
  expect(manifest.filename).toBe(patch.filename);
  expect(manifest.release_revision ?? 0).toBe(patch.release_revision ?? 0);
  for (const platform of ["windows", "osx"]) {
    const files = manifest.platforms[platform].files;
    expect(files).toHaveLength(1);
    const { path, sha256 } = files[0].source;
    expect(digest(readFileSync(join(base, "he", path)))).toBe(sha256);
  }
  expect(JSON.parse(readFileSync(join(base, "he-nikud/provenance.json"), "utf8"))).toMatchObject({
    release_ready: false,
    status: "withdrawn",
  });
});
