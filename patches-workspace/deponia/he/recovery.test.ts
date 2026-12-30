import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "csv-parse/sync";

const read = (path: string) => readFileSync(path, "utf8");
const csv = (name: string) => parse(read(name + ".csv"), { from_line: 2 }) as string[][];
const tokens = (s: string) => s.match(/<[^>]+>|\{[^}]+\}|\\[rnt]|\d+|%[sd]|\*/g) ?? [];
test("Deponia source keys, controls, keyboard literals and UI links", () => {
  const rows = csv("translation-catalog");
  const byKey = new Map(rows.map(([id, en, he]) => [id, [en, he]]));
  assert.equal(rows.length, 17766);
  assert.equal(byKey.size, rows.length);
  const locked = new Set("71190 71193 71196 71199 71202 71206 71211 71218 71223 71229".split(" "));
  for (const [key, en, he] of rows) {
    assert(key && en && he);
    assert.deepEqual(tokens(he), tokens(en), key);
    if (locked.has(key)) assert.equal(he, en);
    else assert.match(he, /[א-ת]/, key);
  }
  const ui = csv("ui-keys");
  assert.equal(new Set(ui.map((row) => row[0])).size, 1263);
  for (const [key, en, he] of ui) assert.deepEqual(byKey.get(key), [en, he]);
});
