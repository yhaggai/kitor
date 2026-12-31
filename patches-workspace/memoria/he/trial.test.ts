import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("disposable trial rejects a changed game file before rollback and preserves language choice", {
  skip: process.platform !== "darwin",
}, (t) => {
  const root = mkdtempSync(join(tmpdir(), "memoria-trial-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const render = join(root, "render");
  const media = join(root, "media");
  const assets = join(render, "memoria-he");
  const target = join(root, "Test.app/Contents/Resources");
  const clean = join(root, "Clean.app/Contents/Resources");
  const files = ["lua/voices_EN.lua"];
  mkdirSync(assets, { recursive: true });
  mkdirSync(media);
  writeFileSync(join(assets, "rows.so"), "placeholder");
  writeFileSync(join(render, "voices_EN.lua"), "trial");
  const report: Record<string, string> = {};
  for (let i = 0; i < 22; i++) {
    const name = "video.vv" + String(i).padStart(3, "0");
    files.push("videos/" + name);
    writeFileSync(join(media, name), name);
    report[name] = createHash("sha256").update(name).digest("hex");
  }
  writeFileSync(join(media, "report.json"), JSON.stringify(report));
  writeFileSync(
    join(assets, "hebrew-movies.json"),
    JSON.stringify(Object.fromEntries(Object.keys(report).map((n) => [n, []])))
  );
  for (const dir of [clean, target]) {
    for (const sub of ["videos", "lua"]) mkdirSync(join(dir, sub), { recursive: true });
    for (const file of files) writeFileSync(join(dir, file), "original-" + file);
  }
  const run = (op: string) =>
    execFileSync(process.execPath, ["trial.ts", op, root, render, media, "trial1"], {
      stdio: "pipe",
    });
  run("install");
  const pref = join(target, "memoria-he/text-language");
  writeFileSync(pref, "English");
  const lua = join(target, files[0]!);
  writeFileSync(lua, "unexpected change");
  assert.throws(() => run("restore"));
  assert.equal(readFileSync(lua, "utf8"), "unexpected change");
  assert.equal(readFileSync(join(target, files[1]!), "utf8"), "video.vv000");
  writeFileSync(lua, "trial");
  run("restore");
  for (const file of files)
    assert.deepEqual(readFileSync(join(target, file)), readFileSync(join(clean, file)));
  assert(!existsSync(join(target, "memoria-he")));
  assert.equal(readFileSync(join(root, "trial1/retained/text-language"), "utf8"), "English");
});
