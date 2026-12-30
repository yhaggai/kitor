import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import test from "node:test";
import { catalog } from "./catalog.ts";

test("edits stay keyed and preserve timing tags", () => {
  const file = `${mkdtempSync(`${tmpdir()}/satinav-`)}/edit.csv`;
  const src = readFileSync("../translation-catalog.csv", "utf8");
  const current = catalog();
  assert.equal(current.size, 14379);
  writeFileSync(file, src.replace(/text\/619,New Game,[^\n]+/, "text/619,New Game,הַתְחָלָה"));
  const edit = catalog(file);
  assert.equal(edit.get("text/619"), "הַתְחָלָה");
  assert.equal(edit.get("text/314"), current.get("text/314"));
  writeFileSync(file, src.replace("!<pa>", "!"));
  assert.throws(() => catalog(file));
});
test("D406 keeps the exact pause on each silent branch only", () => {
  const file = `${mkdtempSync(`${tmpdir()}/satinav-`)}/silences.csv`;
  function check(id: number, en: string, he: string) {
    writeFileSync(file, `key,english,hebrew\ntext/${id},${en},${he}\n`);
    return catalog(file);
  }
  for (const id of [11016, 11018, 11020]) {
    assert.equal(check(id, "…<pa>", "…<pa>").get(`text/${id}`), "…<pa>");
    assert.throws(() => check(id, "…<pa>", "...<pa>"));
    assert.throws(() => check(id, "…", "…"));
    assert.throws(() => check(id, "…<pa>", "שֶׁקֶט<pa>"));
  }
  assert.throws(() => check(11017, "…<pa>", "…<pa>"));
});
