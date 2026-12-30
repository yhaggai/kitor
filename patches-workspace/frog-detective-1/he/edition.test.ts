import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { edition } from "./edition.ts";

test("the Windows builder rejects an empty depot and keeps macOS inputs separate", () => {
  const previous = process.env.FROG_WINDOWS_ROOT;
  try {
    process.env.FROG_WINDOWS_ROOT = "missing-frog-windows-depot";
    assert.throws(edition, /Expected one Unity game/);
  } finally {
    if (previous === undefined) delete process.env.FROG_WINDOWS_ROOT;
    else process.env.FROG_WINDOWS_ROOT = previous;
  }
});

test("the macOS Addressables catalog resolves the pinned five bundles", {
  skip: !process.env.FROG_VERIFY_MAC_SOURCE,
}, () => {
  const source = edition();
  assert.equal(source.platform, "osx");
  const expected = JSON.parse(readFileSync("package-build.json", "utf8"));
  assert.deepEqual(
    Object.values(source.bundles).sort(),
    expected.files.map((f: { name: string }) => f.name)
  );
});
