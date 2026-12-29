import { globSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

const dir =
  homedir() +
  "/Library/Application Support/Steam/steamapps/common/Frog_Detective_1/The_Haunted_Island.app/Contents/Resources/Data/StreamingAssets/aa/StandaloneOSX/";

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { diffSync, patchSync } from "@bsdiff-rust/node";

const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const bundles = globSync("{d68fb,ec1ce,9a88d,803561,c183fa}*.bundle", { cwd: dir }).sort();
assert.equal(bundles.length, 5);
mkdirSync("delta", { recursive: true });
const files = bundles.map((name) => {
  const original = dir + name,
    target = "stage/" + name,
    patch = "delta/" + name + ".bsdiff",
    verify = "stage/" + name + ".restored";
  diffSync(original, target, patch);
  patchSync(original, verify, patch);
  assert.equal(hash(verify), hash(target));
  return { name, original: hash(original), patched: hash(target), delta: hash(patch) };
});
const manifest = {
  steam: 963000,
  build: 20248634,
  platform: "macOS",
  language: "he",
  catalog: hash("translation-catalog.csv"),
  font: hash("PlaypenSansHebrew.ttf"),
  files,
};
writeFileSync("package-build.json", JSON.stringify(manifest, null, 2) + "\n");
console.log("Verified", files.length, "deltas");
const changes = files.map((f) => {
  const path =
    "The_Haunted_Island.app/Contents/Resources/Data/StreamingAssets/aa/StandaloneOSX/" + f.name;
  return {
    path,
    operation: "modify",
    original_sha256: f.original,
    installed_sha256: f.patched,
    source: { kind: "bsdiff", path: "delta/" + f.name + ".bsdiff", sha256: f.delta, input: path },
  };
});
const plan = {
  schema_version: 1,
  scummvm_id: "frog-detective-1",
  language: "he",
  version: "0.1.6",
  release_revision: 1,
  filename: "frog-detective-1-he-0.1.6-osx.zip",
  platforms: { osx: { files: changes } },
};
writeFileSync("patch.osx.candidate.json", JSON.stringify(plan, null, 2) + "\n");
