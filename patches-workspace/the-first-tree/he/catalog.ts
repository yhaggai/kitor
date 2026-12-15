import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const rows: string[][] = parse(readFileSync("the-first-tree-contributions.csv"));
assert.deepEqual(rows.shift(), ["id", "context", "english", "hebrew"]);
assert.equal(rows.length, 182);
const byId = new Map(rows.map((row) => [row[0], row]));
assert.equal(byId.size, rows.length);
export function translation(id: string, context: string, en: string) {
  const row = byId.get(id);
  assert(row && row.length === 4, id);
  assert.deepEqual(row.slice(1, 3), [context, en.replaceAll("\n", "\\n")], id);
  assert(/[\u05b0-\u05bb]/.test(row[3]) && !/[\r\n\t\u202a-\u202e\u2066-\u2069]/.test(row[3]), id);
  return row[3];
}
