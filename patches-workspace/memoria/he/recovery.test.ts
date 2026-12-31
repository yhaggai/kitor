import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "csv-parse/sync";
import { validateLine } from "./controls.ts";

type Row = { key: string; english: string; hebrew: string };
const rows: Row[] = parse(readFileSync("translation-catalog.csv"), { columns: true });
const catalog = new Map(rows.map((row) => [row.key, row]));

test("recovered records retain unique keys, protected tokens and pointed text", () => {
  assert.equal(catalog.size, rows.length);
  const shared = new Map<string, Row>();
  for (const row of rows) {
    validateLine(row.key, row.english, row.hebrew);
    if (!row.key.startsWith("text/")) continue;
    assert.match(row.key, /^text\/\d+\/\d+$/);
    const slot = row.key.split("/")[2]!;
    const other = shared.get(slot);
    if (other) {
      assert.equal(other.english, row.english, row.key);
      assert.equal(other.hebrew, row.hebrew, row.key);
    }
    shared.set(slot, row);
  }
});
test("recovered text review records point to the corresponding source and draft", () => {
  const queue: { key: string; source: string; draft: string }[] = JSON.parse(
    readFileSync("review/text-recovery.json", "utf8")
  );
  assert.equal(new Set(queue.map((r) => r.key)).size, queue.length);
  for (const item of queue) {
    const row = catalog.get(item.key);
    assert.equal(row?.english, item.source, item.key);
    assert.equal(row?.hebrew, item.draft, item.key);
  }
});

test("each recovered runtime draft has a review question and traceable context", () => {
  const queue: {
    key: string;
    question: string;
    nearbyInExport: { key: string; source: string }[];
  }[] = JSON.parse(readFileSync("review/text-recovery.json", "utf8"));
  assert.equal(queue.length, rows.filter((r) => r.key.startsWith("text/")).length);
  for (const item of queue) {
    assert.ok(item.question.trim(), item.key);
    for (const nearby of item.nearbyInExport) {
      assert.notEqual(nearby.key, item.key);
      assert.match(nearby.key, /^text\/\d+\/\d+$/);
      if (catalog.has(nearby.key)) assert.equal(catalog.get(nearby.key)?.english, nearby.source);
    }
  }
});

test("runtime inventory has a matching draft or a documented non-text or legacy entry", () => {
  const inventory: { key: string; source: string; disposition: string }[] = parse(
    readFileSync("review/runtime-coverage.csv"),
    { columns: true }
  );
  assert.equal(inventory.length, 18373);
  assert.equal(new Set(inventory.map((r) => r.key)).size, inventory.length);
  const exceptions = new Map<string, RegExp>([
    ["empty", /^$/],
    ["sound-only", /^$/],
    ["number", /^\d+$/],
    ["timing", /^\{_(pause_\d+ms|placeholder)_\}<pa>$/],
    ["control", /^(?:<vs=\w+>\s*)+$/],
    ["mystery-marker", /^\?\?\?$/],
    ["star", /^\{\*\}$/],
    ["placeholder", /^\{_Placeholder_\}$/],
    [
      "inactive-legacy-credits",
      /^Daedalic Entertainment presentsDas Schwarze Auge: Satinavs Ketten/,
    ],
  ]);
  const drafts = new Set<string>();
  for (const item of inventory) {
    if (item.disposition === "draft") {
      assert.equal(catalog.get(item.key)?.english, item.source, item.key);
      drafts.add(item.key);
    } else {
      assert.ok(exceptions.get(item.disposition)?.test(item.source), item.key);
      if (item.disposition === "inactive-legacy-credits")
        assert.equal(item.key, "text/62512/415545");
    }
  }
  assert.deepEqual(
    drafts,
    new Set(rows.filter((r) => r.key.startsWith("text/")).map((r) => r.key))
  );
});

test("only the six documented exit recordings receive captions without source text", () => {
  const mapping: Record<string, string> = JSON.parse(
    readFileSync("review/sound-only.json", "utf8")
  );
  assert.equal(Object.keys(mapping).length, 6);
  const blanks = rows.filter((r) => r.key.startsWith("text/") && !r.english);
  assert.deepEqual(blanks.map((r) => r.key).sort(), Object.keys(mapping).sort());
  const queue: { key: string; sound: string }[] = JSON.parse(
    readFileSync("review/text-recovery.json", "utf8")
  );
  const paths = new Map(queue.map((r) => [r.key, r.sound.split("#")[0]]));
  for (const row of blanks) {
    const reference = mapping[row.key]!;
    assert.equal(row.hebrew, catalog.get(reference)?.hebrew.replace(/<pa>$/, ""));
    assert.equal(paths.get(row.key), paths.get(reference));
    assert.match(paths.get(row.key)!, /\/7010\/7010_tentakel_0[23]\.ogg$/);
  }
  assert.throws(() => validateLine("text/1/2", "", "מִלָּה"));
});
