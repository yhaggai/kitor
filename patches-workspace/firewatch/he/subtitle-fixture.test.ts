import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { encode, fields, objects } from "../../truberbrook/he/unity.ts";

const stage = process.argv[2];
const data = objects(readFileSync(join(stage, "resources.assets"))).find(
  (row) => row.id === 908
)?.data;
assert(data);
const start = 32 + encode(fields(data, 28, 1)[0]).length;
const entries = fields(data, start, data.readInt32LE(start - 4) * 2);
const rows: { ids: string; english: string }[] = parse(
  readFileSync(new URL("catalog.csv", import.meta.url)),
  { columns: true }
);
const row = rows.find((r: { ids: string }) => r.ids.startsWith("278:34 "));
assert(row && row.english.includes("black widow"));
const lines = ["Henry", row.english].map((key) => {
  const index = entries.indexOf(key);
  assert(index >= 0 && index % 2 === 0);
  const value = entries[index + 1];
  assert(/[\ue000-\uf8ff]/u.test(value) && !value.includes("\n"));
  return value;
});
writeFileSync(join(stage, "caption.txt"), lines.join("\n"));
