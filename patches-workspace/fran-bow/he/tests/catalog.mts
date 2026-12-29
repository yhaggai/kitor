import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { gameText } from "../display.mts";
import "../font.mts";

const source: string[][] = parse(readFileSync("translation-catalog.csv"));
assert.deepEqual(source.shift(), ["key", "english", "hebrew"]);
const rows = new Map(source.map(([id, en, he]) => [id, he ? gameText(he) : en]));
assert.equal(rows.size, 9040);
const map: Record<string, string> = JSON.parse(readFileSync("build/clusters.json", "utf8"));
const decoded = new Map(Object.entries(map).map(([sequence, code]) => [code, sequence]));
assert.equal(decoded.size, Object.keys(map).length);
const result = readFileSync("build/Hebrew.txt", "utf8").trimEnd().split("\n");
assert.equal(result.shift(), "id|Hebrew");
assert.equal(result.length, 9040);
const scenes: Record<string, string> = JSON.parse(readFileSync("scenes.json", "utf8"));
for (const [key, text] of Object.entries(scenes)) {
  assert.ok(!rows.has(key) && /[א-ת]/u.test(text), key);
  rows.set(key, gameText(text));
}
for (const part of [1, 2, 3]) assert.ok(rows.has("Warnings/English " + part));
result.push(...readFileSync("build/FranScenes.txt", "utf8").split("\n"));
for (const line of result) {
  const [id, text, ...extra] = line.split("|");
  assert.equal(extra.length, 0);
  const expected = rows.get(id);
  assert.notEqual(expected, undefined, "Unexpected ID " + id);
  const restored = text
    .replace(/[\ue000-\uf8ff]/gu, (c) => {
      const value = decoded.get(c);
      assert.ok(value, "Unknown compiled glyph at " + id);
      return value;
    })
    .replaceAll("[break]", "\n");
  assert.equal(
    restored.normalize("NFC"),
    expected!.replace(/\r\n?/g, "\n").normalize("NFC"),
    "Row " + id
  );
  rows.delete(id);
}
assert.equal(rows.size, 0);
console.log("All", result.length, "compiled rows round-trip");

assert.equal(gameText("אֲנִי פְרָאן!"), "אני פְרָאן!");
assert.equal(gameText("לִמְצֹא"), "למצוא");
assert.throws(() => gameText("שלום"), /Missing source niqqud/);
assert.equal(gameText("אֲנִי מְאֻשָּׁר!"), "אני מאושר!");
assert.equal(gameText("הַבֻּבָּה"), "הבובה");
assert.equal(gameText("פְרָאן בּוֹ"), "פְרָאן בּוֹ");
assert.equal(gameText("בּוֹ"), "בו");

const coverage: {
  count: number;
  translated: number;
  unchanged: number;
  retained: Record<string, number[]>;
  pending: number[];
} = JSON.parse(readFileSync("coverage.json", "utf8"));
const translatedIds = source.filter((row) => row[2]).map((row) => Number(row[0]));
const preserved = Object.values(coverage.retained).flat();
assert.equal(coverage.count, source.length);
assert.equal(coverage.translated, translatedIds.length);
assert.equal(coverage.unchanged, preserved.length);
assert.deepEqual(
  [...translatedIds, ...preserved, ...coverage.pending].sort((a, b) => a - b),
  source.map((row) => Number(row[0])).sort((a, b) => a - b)
);
assert.ok(coverage.retained.puzzleCode.includes(6379));
assert.ok(coverage.retained.animation.includes(120));
assert.ok(coverage.retained.marker.includes(6685));
assert.ok(translatedIds.includes(6848));
assert.deepEqual(coverage.pending, []);
