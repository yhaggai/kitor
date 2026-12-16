import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";
import { writePackageZip } from "./package-zip.ts";

test("patch ZIP preserves its bytes across source timestamps and roots", () => {
  const root = mkdtempSync(join(tmpdir(), "full-throttle-zip-"));
  const manifest = Buffer.from('{"schema_version":1}');
  const payload = Buffer.from([0, 25, 200, 255]);
  try {
    for (const year of [2001, 2026]) {
      const staged = join(root, String(year));
      mkdirSync(join(staged, "deltas"), { recursive: true });
      const file = join(staged, "patch.json");
      writeFileSync(file, manifest);
      const delta = join(staged, "deltas", "foo.bsdiff");
      writeFileSync(delta, payload);
      const date = new Date(year, 0, 1);
      for (const path of [file, delta]) utimesSync(path, date, date);
      writePackageZip(staged, join(root, `${year}.zip`));
    }
    const archive = readFileSync(join(root, "2001.zip"));
    expect(archive.equals(readFileSync(join(root, "2026.zip")))).toBe(true);
    expect(unzipSync(archive)).toEqual({
      "deltas/foo.bsdiff": new Uint8Array(payload),
      "patch.json": new Uint8Array(manifest),
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
