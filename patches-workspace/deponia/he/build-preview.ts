import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { packHook, packImages } from "./pack-images.ts";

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
const text = source("hook.lua").toString();
const images = new Set(Array.from(text.matchAll(/kitor-he\/([a-f0-9]{64}\.png)/g), (m) => m[1]!));
assert.equal(images.size, 7396);
const pack = packImages(art, [...images].sort());
const hook = Buffer.from(packHook(text, pack.ranges));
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
const tracks = JSON.parse(readFileSync(join(movie, "cues.json"), "utf8")) as Record<
  string,
  { start: number; end: number; sprite: string }[]
>;
const cues = Object.values(tracks).flat();
const captions = packImages(
  movie,
  cues.map((cue) => cue.sprite)
);
assert.equal(captions.ranges.size, 135);
for (const cue of cues) Object.assign(cue, captions.ranges.get(cue.sprite));
const files = [];
mkdirSync(out);
for (const [name, destination, data] of [
  ["images.bin", "kitor-he", pack.bytes],
  ["captions.bin", "kitor-movie", captions.bytes],
  ["cues.json", "kitor-movie", Buffer.from(JSON.stringify(tracks))],
  ["captions.so", "kitor-movie", readFileSync(join(movie, "captions.so"))],
] as const) {
  const sha256 = hash(data);
  writeFileSync(join(out, name), data);
  files.push({
    path: root + destination + "/" + name,
    operation: "create",
    installed_sha256: sha256,
    source: { kind: "copy", path: name, sha256 },
  });
}
files.push({
  path: lua,
  operation: "modify",
  original_sha256: input,
  installed_sha256: hash(Buffer.concat([base, delta])),
  source: { kind: "reconstruct", input: lua, path: "hook.json", sha256: hash(recipe) },
});
writeFileSync(join(out, "hook.json"), recipe);
const version = "0.0.6-preview";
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
