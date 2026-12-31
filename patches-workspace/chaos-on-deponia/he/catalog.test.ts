import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { catalogPath, loadCatalog } from "./catalog.ts";

test("canonical Chaos catalog keeps recovered IDs, Hebrew text and control tokens", () => {
  const rows = loadCatalog();
  assert.equal(rows.length, 19701);
  assert.equal(new Set(rows.map(([id]) => id)).size, 19701);
  assert.equal(rows[0]?.[0], "2");
  assert.equal(rows[0]?.[2], "רוּפוּס");
  const digest = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
  assert.equal(digest, "2c1b726ad4fd3f2d0448dbe0609b8a2b71e2355030400a5304aaa109c383ec0e");
});
