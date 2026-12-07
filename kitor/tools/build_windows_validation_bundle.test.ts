import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { writeZip } from "./zip_store";

describe("portable validation ZIP", () => {
  test("uses deflate with verified original content", () => {
    const dir = mkdtempSync(join(tmpdir(), "kitor-validation-"));
    try {
      const path = join(dir, "bundle.zip");
      const content = Buffer.from("translation payload".repeat(100));
      writeZip(path, new Map([["payload/data", content]]), true);
      const zip = readFileSync(path);
      expect(zip.readUInt32LE(0)).toBe(0x04034b50);
      expect(zip.readUInt16LE(8)).toBe(8);
      const nameLength = zip.readUInt16LE(26);
      const size = zip.readUInt32LE(18);
      expect(inflateRawSync(zip.subarray(30 + nameLength, 30 + nameLength + size))).toEqual(
        content
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
