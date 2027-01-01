import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "csv-parse/sync";
import { selective, unpoint } from "./niqqud.ts";

test("plain text removes Hebrew marks and preserves punctuation and markup", () => {
  const text = "״שָׁלוֹם־עוֹלָם!״<pa><br/>כֵּן׃ 42?";
  assert.equal(unpoint(text), "״שלום־עולם!״<pa><br/>כן׃ 42?");
  assert.equal(selective(text, "Hello, world!<pa><br/>Yes: 42?"), unpoint(text));
});

test("selective text retains pronunciation help for names and cursor", () => {
  assert.equal(selective("רוּפוּס", "Rufus"), "רוּפוּס");
  assert.equal(selective("גּוֹל", "Goal"), "גוֹל");
  assert.equal(selective("הַסַּמָּן", "cursor"), "הסַמָּן");
});

test("both modes preserve all letters, punctuation and markup across both catalogs", () => {
  for (const path of ["translation-catalog.csv", "subtitles/video-catalog.csv"]) {
    const rows: string[][] = parse(readFileSync(path), { from_line: 2 });
    assert(rows.length);
    for (const [id, english, hebrew] of rows) {
      assert(id && english !== undefined && hebrew !== undefined);
      const plain = hebrew.replace(/\p{Mark}/gu, "");
      assert.equal(unpoint(hebrew), plain, id);
      assert.equal(selective(hebrew, english).replace(/\p{Mark}/gu, ""), plain, id);
    }
  }
});
