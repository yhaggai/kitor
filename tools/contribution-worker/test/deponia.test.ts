import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog } from "../src/catalogs";
import { apply } from "../src/csv";

test("Deponia preserves timing cues, untouched rows and fixed keyboard labels", async () => {
  const config = catalog("deponia");
  const source = await readFile(new URL("../../../" + config.path, import.meta.url), "utf8");
  const edit = "מָה עַכְשָׁו?<pa>";
  const changed = await apply(source, { "2:60184": edit }, config);
  assert.notEqual(changed, source);
  const otherRows = (csv: string) => csv.split("\n").filter((line) => !/^"?60184"?,/.test(line));
  assert.deepEqual(otherRows(changed), otherRows(source));
  assert.ok(changed.includes(edit));
  await assert.rejects(apply(source, { "2:60184": "מָה עַכְשָׁו?" }, config), { status: 400 });
  await assert.rejects(apply(source, { "2:71190": "א" }, config), { status: 400 });
});
