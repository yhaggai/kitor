import assert from "node:assert/strict";
import test from "node:test";
import { readCatalog, registerCatalogGlyphs } from "./catalog.ts";

const source: Record<string, [string, string]> = { "room4.1": ['Say "yes", now!', "כֵּן"] };
const header = "id,context,english,hebrew\r\n";
const row = 'room4.1,room4,"Say ""yes"", now!","כֵּן, ""עַכְשָׁו"" "';
test("catalog keeps quotes, trailing spaces and niqqud on contributor edits", () => {
  const m = readCatalog(header + row + "\r\n", source);
  assert.equal(m["room4.1"][1], 'כֵּן, "עַכְשָׁו" ');
});
test("reject duplicate, missing, mistranscribed and unpointed catalog rows", () => {
  for (const bad of [
    "",
    row + "\n" + row,
    row.replace("yes", "no"),
    row.slice(0, -1),
    row.replace(/\p{M}/gu, ""),
  ])
    assert.throws(() => readCatalog(header + bad, source));
});

test("reuses canonically equivalent glyphs and appends new clusters without shifting codes", () => {
  const order = ["א", "מָּ"];
  const entries: Record<string, [string, string]> = {
    "room4.1": ["Source", "מָּ תֵּ תֵּ"],
  };
  const registered = registerCatalogGlyphs(entries, order);
  assert.equal(registered["room4.1"][1], "מָּ תֵּ תֵּ");
  assert.deepEqual(order, ["א", "מָּ", "תֵּ"]);
  registerCatalogGlyphs(registered, order);
  assert.deepEqual(order, ["א", "מָּ", "תֵּ"]);
});
