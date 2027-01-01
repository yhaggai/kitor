import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { movieCues } from "./movie-cues.ts";
import { checkArtworkReferences } from "./pack-images.ts";

const [dir, original] = process.argv.slice(2);
assert(dir && original, "Supply unpacked preview and pristine voices_EN.lua");
const read = (name: string) => readFileSync(join(dir, name));
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const manifest = JSON.parse(read("patch.json").toString());
assert.equal(manifest.scummvm_id, "deponia");
assert.deepEqual(manifest.files, []);
// Exact concatenation of the two approved illustrations in pack order.
assert.equal(
  hash(read("images.bin")),
  "fdf580fbcaf14fb30bc1b7f639dd894499d3a0fe5e4a44e8e36df2ea752a581f"
);
assert.deepEqual(readdirSync(dir).sort(), [
  "captions.so",
  "cues.json",
  "font.so",
  "hook.json",
  "images.bin",
  "patch.json",
]);
assert.deepEqual(JSON.parse(read("cues.json").toString()), movieCues());
const paths = new Map([
  ["images.bin", "kitor-he/images.bin"],
  ["font.so", "kitor-he/font.so"],
  ["captions.so", "kitor-movie/captions.so"],
  ["cues.json", "kitor-movie/cues.json"],
  ["hook.json", "lua/voices_EN.lua"],
]);
for (const file of manifest.platforms.osx.files) {
  const name = file.source.path;
  assert(paths.has(name));
  assert.equal(file.path, "Deponia.app/Contents/Resources/" + paths.get(name));
  paths.delete(name);
  const bytes = read(name);
  assert.equal(hash(bytes), file.source.sha256);
  if (name === "hook.json") {
    const base = readFileSync(original);
    const recipe = JSON.parse(bytes.toString());
    assert.equal(file.source.kind, "reconstruct");
    assert.equal(file.source.input, file.path);
    assert.equal(file.original_sha256, hash(base));
    assert.equal(recipe.input_sha256, hash(base));
    assert.equal(recipe.operations.length, 2);
    assert.deepEqual(recipe.operations[0], { offset: 0, length: base.length });
    const delta = Buffer.from(recipe.operations[1].hex, "hex");
    checkArtworkReferences(delta.toString("utf8"));
    const lua = Buffer.concat([base, delta]);
    assert.equal(lua.length, recipe.output_size);
    assert.equal(hash(lua), file.installed_sha256);
  } else {
    assert.equal(file.source.kind, "copy");
    assert.equal(hash(bytes), file.installed_sha256);
  }
}
assert.equal(paths.size, 0);
