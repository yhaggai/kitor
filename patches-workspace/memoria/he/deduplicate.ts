import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function deduplicate(folder: string, reused: Record<string, string> = {}) {
  const files = readdirSync(folder)
    .filter((n) => /^\d+\.png$/.test(n))
    .sort();
  const originals = new Map<string, string>();
  const mapping: Record<string, string> = {};
  for (const file of files) {
    const bytes = readFileSync(join(folder, file));
    const hash = createHash("sha256").update(bytes).digest("hex");
    const original = originals.get(hash);
    if (original) {
      assert.deepEqual(bytes, readFileSync(join(folder, original)));
      unlinkSync(join(folder, file));
    } else originals.set(hash, file);
    mapping[file.slice(0, -4)] = (original ?? file).slice(0, -4);
  }
  for (const [id, source] of Object.entries(reused)) {
    assert(!mapping[id] && mapping[source]);
    mapping[id] = mapping[source]!;
  }
  writeFileSync(join(folder, "images.json"), JSON.stringify(mapping), { flag: "wx" });
  return mapping;
}
