import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const source = process.env.KITOR_FIRST_TREE_WINDOWS_ROOT;
assert(source);
const root = mkdtempSync(resolve("out/windows-check-"));
const data = "TheFirstTree_Data";
const output = join(root, "The First Tree Hebrew");
const list = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(dir.length + 1))
    .sort();
async function digest(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
const originals = new Map<string, string>();
for (const file of list(source)) originals.set(file, await digest(join(source, file)));
execFileSync("unzip", ["-q", "out/TheFirstTree-he-windows.zip", "-d", root]);
const installer = join(root, "TreeHebrewWindows/install.ts");
execFileSync(process.execPath, [installer, source], { stdio: "inherit" });
const changes = list(resolve("out/WindowsStage", data)).map((file) => join(data, file));
assert.equal(changes.length, 189);
assert.deepEqual(list(output), [...new Set([...originals.keys(), ...changes])].sort());
for (const [file, sha] of originals) {
  assert.equal(await digest(join(source, file)), sha, file);
  if (!changes.includes(file)) assert.equal(await digest(join(output, file)), sha, file);
}
for (const file of changes)
  assert.deepEqual(
    readFileSync(join(output, file)),
    readFileSync(join("out/WindowsStage", file)),
    file
  );
assert.throws(
  () => execFileSync(process.execPath, [installer, source], { stdio: "pipe" }),
  /Move the existing Hebrew copy/
);
console.log(originals.size, "original files intact,", changes.length, "verified patch outputs");
