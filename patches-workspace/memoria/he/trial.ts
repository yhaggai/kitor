// Disposable Mac trial. No registry activation or changes in a Steam library.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const [operation, workspace, render, media, trial] = process.argv.slice(2);
assert(operation && workspace && render && media && trial);
assert(/^trial\d+$/.test(trial));
const root = realpathSync(workspace);
const source = join(root, "Clean.app/Contents/Resources");
const target = join(root, "Test.app/Contents/Resources");
const staging = join(root, trial);
const installedFolder = join(target, "memoria-he");
const manifest = join(staging, "manifest.json");
const stage = operation === "install" ? realpathSync(render) : "";
const videos = operation === "install" ? realpathSync(media) : "";
assert.equal(realpathSync(target), target);
assert.equal(realpathSync(source), source);
assert.notEqual(lstatSync(source).ino, lstatSync(target).ino);
const hash = (file: string) => {
  assert(lstatSync(file).isFile() && realpathSync(file) === file, file);
  return createHash("sha256").update(readFileSync(file)).digest("hex");
};
function clone(from: string, to: string) {
  assert(!existsSync(to));
  execFileSync("/bin/cp", ["-c", from, to]);
}
function inventory(folder: string) {
  const list = readdirSync(folder)
    .filter((n) => n !== "text-language")
    .sort();
  if (existsSync(join(folder, "text-language"))) {
    assert(lstatSync(join(folder, "text-language")).isFile());
    assert(["Hebrew", "English"].includes(readFileSync(join(folder, "text-language"), "utf8")));
  }
  assert(
    list.every((name) => /^(?:\d+\.png|rows\.so|hebrew-movies\.json|images\.json)$/.test(name))
  );
  return Object.fromEntries(list.map((name) => [name, hash(join(folder, name))]));
}
type Entry = { name: string; before: string; after: string; mode: number };
type Report = { build: string; state: string; entries: Entry[]; images: Record<string, string> };
function record(r: Report, state: string) {
  r.state = state;
  writeFileSync(manifest + ".new", JSON.stringify(r, null, 2) + "\n", { flag: "wx" });
  renameSync(manifest + ".new", manifest);
}
function restore(r: Report) {
  assert.equal(realpathSync(staging), staging);
  assert.equal(r.entries.length, 23);
  assert.equal(new Set(r.entries.map((e) => e.name)).size, 23);
  assert.equal(
    createHash("sha256")
      .update(JSON.stringify({ entries: r.entries, images: r.images }))
      .digest("hex"),
    r.build
  );
  if (existsSync(installedFolder)) {
    assert.equal(realpathSync(installedFolder), installedFolder);
    assert.deepEqual(inventory(installedFolder), r.images);
  }
  for (const e of r.entries) {
    assert(/^(videos\/video\.vv\d{3}|lua\/voices_EN\.lua)$/.test(e.name));
    assert.equal(hash(join(staging, e.name)), e.before);
    assert.equal(hash(join(source, e.name)), e.before);
    assert([e.before, e.after].includes(hash(join(target, e.name))), e.name);
  }
  for (const e of [...r.entries].reverse()) {
    const file = join(target, e.name);
    if (hash(file) === e.before) continue;
    const temp = join(staging, "restore");
    clone(join(staging, e.name), temp);
    chmodSync(temp, e.mode);
    renameSync(temp, file);
    assert.equal(hash(file), e.before);
  }
  if (existsSync(installedFolder)) {
    assert.equal(realpathSync(installedFolder), installedFolder);
    assert(!existsSync(join(staging, "retained")));
    renameSync(installedFolder, join(staging, "retained"));
  }
  record(r, "restored");
  console.log(r.build, r.state, r.entries.length);
}
if (operation === "restore") {
  const report: Report = JSON.parse(readFileSync(manifest, "utf8"));
  assert(["installed", "ready"].includes(report.state));
  restore(report);
} else {
  assert.equal(operation, "install");
  assert(!existsSync(installedFolder));
  const report: Record<string, string> = JSON.parse(
    readFileSync(join(videos, "report.json"), "utf8")
  );
  assert.equal(Object.keys(report).length, 22);
  const files = Object.keys(report)
    .sort()
    .map((n) => {
      assert(/^video\.vv\d{3}$/.test(n));
      const src = join(videos, n);
      assert.equal(hash(src), report[n]);
      return { name: "videos/" + n, src };
    });
  files.push({ name: "lua/voices_EN.lua", src: join(stage, "voices_EN.lua") });
  mkdirSync(staging);
  mkdirSync(join(staging, "videos"));
  mkdirSync(join(staging, "lua"));
  const entries = files.map(({ name, src }) => {
    const before = hash(join(source, name)),
      file = join(target, name);
    assert.equal(hash(file), before);
    clone(file, join(staging, name));
    assert.equal(hash(join(staging, name)), before);
    return { name, before, after: hash(src), mode: lstatSync(file).mode & 511 };
  });
  const assets = join(staging, "assets");
  const images = inventory(join(stage, "memoria-he"));
  execFileSync("/bin/cp", ["-cR", join(stage, "memoria-he"), assets]);
  assert(images["hebrew-movies.json"] && images["rows.so"]);
  const cues = JSON.parse(readFileSync(join(assets, "hebrew-movies.json"), "utf8"));
  assert.deepEqual(Object.keys(cues).sort(), Object.keys(report).sort());
  assert.deepEqual(inventory(assets), images);
  const build = createHash("sha256").update(JSON.stringify({ entries, images })).digest("hex");
  const r = { state: "ready", build, entries, images };
  record(r, "ready");
  try {
    renameSync(assets, installedFolder);
    for (const { name, src } of files) {
      const e = entries.find((x) => x.name === name)!;
      const path = join(target, name),
        temp = join(staging, "next");
      clone(src, temp);
      chmodSync(temp, e.mode);
      assert.equal(hash(temp), e.after);
      assert.equal(hash(path), e.before);
      renameSync(temp, path);
      assert.equal(hash(path), e.after);
    }
    assert.deepEqual(inventory(installedFolder), images);
    record(r, "installed");
    console.log(build, files.length, Object.keys(images).length);
  } catch (error) {
    restore(r);
    throw error;
  }
}
