import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";

test("language selection preserves dubs and persists niqqud preferences", () => {
  const output = execFileSync(
    process.execPath,
    [join("node_modules", "fengari-node-cli", "src", "lua-cli.js"), "language.test.lua"],
    { cwd: import.meta.dirname, encoding: "utf8" }
  );
  assert.equal(output.trim(), "verified");
});
