import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parseRows, stagedBundlePath } from "./text_pipeline.ts";

test("reads an empty final CSV field with or without a newline", () => {
  for (const ending of ["", "\n", "\r\n"]) {
    assert.deepEqual(parseRows(`key,english,hebrew\r\nitem,"One, two",${ending}`), [
      { key: "item", english: "One, two", hebrew: "" },
    ]);
  }
});

test("rejects staging paths that resolve inside the source game", (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "disco-stage-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const data = join(dir, "data");
  const source = join(data, "arabic");
  const alias = join(dir, "game-alias");
  const link = join(dir, "bundle-link");
  const dangling = join(dir, "dangling-link");
  mkdirSync(data);
  writeFileSync(source, "original");
  symlinkSync(data, alias, "junction");
  symlinkSync(source, link, "file");
  symlinkSync(join(data, "missing"), dangling, "file");

  assert.throws(() => stagedBundlePath(data, source), /outside the source game/);
  assert.throws(() => stagedBundlePath(data, link), /outside the source game/);
  assert.throws(() => stagedBundlePath(data, join(alias, "new", "arabic")), /outside the source game/);
  assert.throws(() => stagedBundlePath(data, dangling), { code: "ENOENT" });

  const output = join(dir, "staging", "new", "arabic");
  assert.equal(stagedBundlePath(alias, output), output);
});
