import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [original, art, movie, out] = process.argv.slice(2);
assert(
  original && art && movie && out,
  "Supply original voices_EN.lua, art directory, movie directory and new output directory"
);
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const base = readFileSync(original);
const input = hash(base);
assert.equal(input, "59337fae8bbc3bdeb0aa155e901b7adf154ff8e1a91c6701af098efc98bff5e0");
const source = (name: string) => readFileSync(join(import.meta.dirname, name));
const hook = source("hook.lua");
const delta = Buffer.concat([
  hook,
  Buffer.from("\n"),
  source("movie-runtime.lua"),
  source("sign.lua"),
]);
const recipe = Buffer.from(
  JSON.stringify({
    schema_version: 1,
    input_sha256: input,
    output_size: base.length + delta.length,
    operations: [{ offset: 0, length: base.length }, { hex: delta.toString("hex") }],
  })
);
const root = "Deponia.app/Contents/Resources/";
const lua = root + "lua/voices_EN.lua";
const images = new Set(
  Array.from(hook.toString().matchAll(/kitor-he\/([a-f0-9]{64}\.png)/g), (m) => m[1]!)
);
assert.equal(images.size, 7396);
const clips = readdirSync(movie).sort();
assert.equal(clips.length, 137);
assert(clips.includes("captions.so") && clips.includes("cues.json"));
mkdirSync(out);
const files = [];
for (const [dir, path, destination, names] of [
  [art, "art", "kitor-he", images],
  [movie, "movie", "kitor-movie", clips],
] as const) {
  mkdirSync(join(out, path));
  for (const name of names) {
    const data = readFileSync(join(dir, name));
    const sha256 = hash(data);
    if (name !== "captions.so" && name !== "cues.json") assert.equal(name, sha256 + ".png");
    const entry = path + "/" + name;
    writeFileSync(join(out, entry), data);
    files.push({
      path: root + destination + "/" + name,
      operation: "create",
      installed_sha256: sha256,
      source: { kind: "copy", path: entry, sha256 },
    });
  }
}
files.push({
  path: lua,
  operation: "modify",
  original_sha256: input,
  installed_sha256: hash(Buffer.concat([base, delta])),
  source: { kind: "reconstruct", input: lua, path: "hook.json", sha256: hash(recipe) },
});
writeFileSync(join(out, "hook.json"), recipe);
const version = "0.0.5-preview";
const manifest = {
  scummvm_id: "deponia",
  language: "he",
  version,
  release_revision: 1,
  filename: "Deponia-Hebrew-" + version + ".zip",
  schema_version: 1,
  platforms: { osx: { files } },
  files: [],
};
writeFileSync(join(out, "patch.json"), JSON.stringify(manifest, null, 2) + "\n");
