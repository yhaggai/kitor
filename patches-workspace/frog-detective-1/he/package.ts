import { readFileSync } from "node:fs";
import { edition } from "./edition.ts";

const { dir, bundles, stage, relative, platform } = edition();

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { diffSync, patchSync } from "@bsdiff-rust/node";

const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const filesToPatch = Object.values(bundles).sort();
const windows = platform === "windows";
const deltaDir = windows ? "delta/windows/" : "delta/";
const build = windows ? Number(process.env.FROG_WINDOWS_BUILD) : 20248634;
assert(
  Number.isSafeInteger(build) && build > 0,
  "Set FROG_WINDOWS_BUILD from the verified Steam edition"
);
assert.equal(filesToPatch.length, 5);
mkdirSync(deltaDir, { recursive: true });
const files = filesToPatch.map((name) => {
  const original = dir + name,
    target = stage + name,
    patch = deltaDir + name + ".bsdiff",
    verify = stage + name + ".restored";
  diffSync(original, target, patch);
  patchSync(original, verify, patch);
  assert.equal(hash(verify), hash(target));
  return { name, original: hash(original), patched: hash(target), delta: hash(patch) };
});
const manifest = {
  steam: 963000,
  build,
  platform: windows ? "Windows" : "macOS",
  language: "he",
  catalog: hash("translation-catalog.csv"),
  font: hash("PlaypenSansHebrew.ttf"),
  files,
};
writeFileSync(
  windows ? "package-build.windows.json" : "package-build.json",
  JSON.stringify(manifest, null, 2) + "\n"
);
console.log("Verified", files.length, "deltas");
const changes: Array<{
  path: string;
  operation: string;
  original_sha256?: string;
  installed_sha256: string;
  source: { kind: string; path: string; sha256: string; input?: string };
}> = files.map((f) => {
  const path = relative + f.name;
  return {
    path,
    operation: "modify",
    original_sha256: f.original,
    installed_sha256: f.patched,
    source: { kind: "bsdiff", path: deltaDir + f.name + ".bsdiff", sha256: f.delta, input: path },
  };
});
if (!windows) {
  for (const name of ["Hebrew.dylib", "dialogue.json", "voices0.bin", "voices1.bin"]) {
    const sha256 = hash("dub/" + name);
    changes.push({
      path: "FrogHebrew/" + name,
      operation: "create",
      installed_sha256: sha256,
      source: { kind: "copy", path: "dub/" + name, sha256 },
    });
  }
}
const plan = {
  schema_version: 1,
  scummvm_id: "frog-detective-1",
  language: "he",
  version: "0.2.0",
  release_revision: 1,
  filename: `frog-detective-1-he-0.2.0-${platform}.zip`,
  platforms: { [platform]: { files: changes } },
};
writeFileSync(`patch.${platform}.candidate.json`, JSON.stringify(plan, null, 2) + "\n");
