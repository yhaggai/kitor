import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog } from "../src/catalogs";
import { apply } from "../src/csv";

test("Primordia accepts a pointed correction and protects cues and marks", async () => {
  const config = catalog("primordia");
  const source = await readFile(new URL("../../../" + config.path, import.meta.url), "utf8");
  const key = "3:a165997e332176b0-1";
  const before = "מָה קָרָה לָכֶם?";
  const after = "מָה אֵרַע לָכֶם?";
  assert.ok(source.includes(before));
  assert.equal(await apply(source, { [key]: after }, config), source.replace(before, after));
  for (const value of ["מה קרה לכם?", "&5 " + after]) {
    await assert.rejects(apply(source, { [key]: value }, config), { status: 400 });
  }
});
