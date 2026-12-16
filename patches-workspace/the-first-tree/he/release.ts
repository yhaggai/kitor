import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { installRuntime } from "./runtime.ts";
import { data as base, game, windows } from "./stage.ts";

const app = resolve(windows ? "out/WindowsStage" : "out/Release.app");
const data = base + "/";
installRuntime(app);
const folder = windows ? "TreeHebrewWindows" : "TreeHebrew";
const root = resolve("out", folder);
mkdirSync(root, { recursive: true });
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
// Each triple copies a source run and then a literal byte run.
function delta(old: Buffer, next: Buffer) {
  const index = new Map<number, number>();
  for (let p = 0; p + 6 <= old.length; p += 3) index.set(old.readUIntLE(p, 6), p);
  let anchor = 0,
    oldPos = 0,
    run = 0;
  const chunks: Buffer[] = [];
  function flush(end: number) {
    const header = Buffer.alloc(12);
    header.writeUInt32LE(oldPos, 0);
    header.writeUInt32LE(run, 4);
    header.writeUInt32LE(end - anchor - run, 8);
    chunks.push(header, next.subarray(anchor + run, end));
    anchor = end;
  }
  for (let i = 0; i + 12 <= next.length; ) {
    const pos = index.get(next.readUIntLE(i, 6));
    if (pos === undefined) {
      i++;
      continue;
    }
    let n = 6;
    while (i + n < next.length && next[i + n] === old[pos + n]) n++;
    if (n < 12) {
      i++;
      continue;
    }
    flush(i);
    oldPos = pos;
    run = n;
    i += n;
  }
  flush(next.length);
  return Buffer.concat(chunks);
}
const files: Record<string, string> = {},
  original: Record<string, string> = {};
for (const name of ["Assembly-CSharp.dll", "Assembly-CSharp-firstpass.dll"]) {
  const file = "Managed/" + name;
  const old = readFileSync(game + data + file),
    next = readFileSync(app + data + file);
  const patch = delta(old, next);
  writeFileSync(join(root, name + ".patch"), patch);
  files[file] = hash(next);
  original[file] = hash(old);
}
const labels = readFileSync("out/TreeHE/labels.tsv", "utf8")
  .trim()
  .split("\n")
  .map((line) => line.split("\t")[1] + ".png");
assert.equal(new Set(labels).size, 183);
for (const file of [
  "Managed/TreeHebrew.dll",
  "StreamingAssets/subtitles_he.xml",
  ...["labels.tsv", "Heebo-LICENSE", ...labels].map((n) => "StreamingAssets/TreeHE/" + n),
]) {
  const target = join(root, file);
  mkdirSync(join(target, ".."), { recursive: true });
  copyFileSync(app + data + file, target);
  files[file] = hash(readFileSync(target));
}
for (const name of ["install.ts", "PLAY.md"])
  copyFileSync(windows && name === "PLAY.md" ? "WINDOWS.md" : name, join(root, name));
writeFileSync(
  join(root, "manifest.json"),
  JSON.stringify({ original, files, ...(windows ? { windows: true } : {}) }, null, 2)
);
const paths = readdirSync(root, { recursive: true, encoding: "utf8", withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name).slice(root.length + 1))
  .sort();
assert.equal(paths.length, Object.keys(files).length + 3);
for (const path of paths) {
  chmodSync(join(root, path), 0o644);
  utimesSync(join(root, path), 1704067200, 1704067200);
}
const zip = execFileSync("/usr/bin/zip", ["-q", "-X", "-", "-@"], {
  cwd: resolve("out"),
  input: paths.map((p) => folder + "/" + p + "\n").join(""),
  env: { ...process.env, TZ: "UTC" },
  maxBuffer: 16 * 1024 * 1024,
});
writeFileSync(windows ? "out/TheFirstTree-he-windows.zip" : "out/TheFirstTree-he-mac.zip", zip);
console.log(zip.length, hash(zip));
