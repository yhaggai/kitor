import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hydrate, safeName } from "./hydrate_patch_inputs";

describe("build input hydration", () => {
  test("rejects traversal and Windows reserved paths", () => {
    for (const name of ["../file", "folder//file", "CON.txt", "file:", "file."]) {
      expect(() => safeName(name)).toThrow();
    }
  });

  test("verifies downloaded content before installing and accepts an existing verified input", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-hydrate-test-"));
    const bytes = Buffer.from("known payload");
    const entry = {
      asset: "source.bin",
      destination: "assets/source.bin",
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    try {
      const spec = { schema_version: 1, release_tag: "inputs", assets: [entry] };
      expect(() =>
        hydrate(root, spec, "yhaggai/kitor", (_, __, asset, dir) => {
          writeFileSync(join(dir, asset), "wrong payload");
        })
      ).toThrow();
      expect(() => readFileSync(join(root, entry.destination))).toThrow();
      hydrate(root, spec, "yhaggai/kitor", (_, __, asset, dir) => {
        writeFileSync(join(dir, asset), bytes);
      });
      expect(readFileSync(join(root, entry.destination))).toEqual(bytes);
      hydrate(root, spec, "yhaggai/kitor", () => {
        throw new Error("should not download");
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("refuses symlink destinations", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-hydrate-test-"));
    try {
      mkdirSync(join(root, "assets"));
      symlinkSync(root, join(root, "assets/link"));
      expect(() =>
        hydrate(
          root,
          {
            schema_version: 1,
            release_tag: "inputs",
            assets: [
              {
                asset: "source.bin",
                destination: "assets/link/source.bin",
                size: 0,
                sha256: "",
              },
            ],
          },
          "yhaggai/kitor",
          () => {}
        )
      ).toThrow("Symlink build destination refused");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
