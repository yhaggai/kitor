import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { preserved } from "./latin.ts";
export function catalog(path = "../translation-catalog.csv") {
  const [header, ...rows] = parse(readFileSync(path)) as string[][];
  assert.deepEqual(header, ["key", "english", "hebrew"]);
  const data = new Map<string, string>();
  for (const [key, en, he] of rows) {
    assert(!data.has(key), key);
    if (preserved.has(key)) {
      assert.equal(en, preserved.get(key));
      assert.equal(he, en);
    } else assert(/[א-ת]/u.test(he) && /[\u05b0-\u05bc]/u.test(he), key);
    const tokens = (s: string) => s.match(/<[^>]*>|\{[^}]*\}|%\w+|\d+/g) ?? [];
    assert.deepEqual(tokens(he), tokens(en), key);
    data.set(key, he);
  }
  return data;
}
