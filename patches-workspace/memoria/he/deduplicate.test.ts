import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { deduplicate } from "./deduplicate.ts";

test("different IDs share only identical pixels and cached aliases follow the final file", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "memoria-images-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const [id, bytes] of [
    ["1", "same"],
    ["2", "same"],
    ["3", "different"],
  ]) {
    writeFileSync(join(folder, id + ".png"), bytes!);
  }
  assert.deepEqual(deduplicate(folder, { "4": "2" }), { "1": "1", "2": "1", "3": "3", "4": "1" });
  assert.deepEqual(readdirSync(folder).sort(), ["1.png", "3.png", "images.json"]);
});
