import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BuildInputs, hydrate, safeName } from "./hydrate_patch_inputs";

function sha(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}
const bytes = Buffer.from("known payload");
const first = Buffer.from("prefix-known ");
const second = Buffer.from("payload-suffix");
const asset = {
  destination: "patches-workspace/game/he/payload/source.bin",
  size: bytes.length,
  sha256: sha(bytes),
  executable: false,
  segments: [
    { bundle: sha(first), offset: 7, size: 6 },
    { bundle: sha(second), offset: 0, size: 7 },
  ],
};
const specification: BuildInputs = {
  schema_version: 2,
  assets: [asset],
  bundles: Object.fromEntries(
    [first, second].map((data) => [
      sha(data),
      { key: `patch-build-inputs/v2/${sha(data)}.bin`, size: data.length },
    ])
  ),
};

describe("R2 build input hydration", () => {
  test("rejects traversal and Windows reserved paths", () => {
    for (const name of ["../file", "folder//file", "CON.txt", "file:", "file."])
      expect(() => safeName(name)).toThrow();
  });
  test("verifies bundles and reconstructed assets, then reuses verified files", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-r2-test-"));
    try {
      expect(() =>
        hydrate(root, specification, "", (_, destination) =>
          writeFileSync(destination, "wrong payload")
        )
      ).toThrow();
      expect(() => readFileSync(join(root, asset.destination))).toThrow();
      hydrate(root, specification, "", (key, destination) =>
        writeFileSync(destination, key.includes(sha(first)) ? first : second)
      );
      expect(readFileSync(join(root, asset.destination))).toEqual(bytes);
      hydrate(root, specification, "", () => {
        throw new Error("Unexpected download");
      });
      writeFileSync(join(root, asset.destination), "revised local output");
      hydrate(
        root,
        specification,
        "",
        () => {
          throw new Error("Source generators should preserve their local output");
        },
        false
      );
      expect(readFileSync(join(root, asset.destination), "utf8")).toBe("revised local output");
      expect(() => hydrate(root, specification)).toThrow("Invalid SHA256 or size");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  test("refuses symlink destinations and invalid bundle keys", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-r2-test-"));
    try {
      mkdirSync(join(root, "patches-workspace"));
      symlinkSync(root, join(root, "patches-workspace/game"), "junction");
      expect(() => hydrate(root, specification)).toThrow("Symlink build destination refused");
      const bad = structuredClone(specification);
      bad.assets[0].destination = "patches-workspace/other/source.bin";
      bad.bundles[sha(first)].key = "untrusted";
      expect(() => hydrate(root, bad)).toThrow("Invalid bundle segment");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
