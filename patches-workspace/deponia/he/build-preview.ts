import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { movieCues } from "./movie-cues.ts";
import { artwork, checkArtworkReferences, packHook, packImages } from "./pack-images.ts";
import { textHook } from "./text-rows.ts";

const root = import.meta.dirname;
const out = join(root, "dist/osx");
const source = (name: string) => readFileSync(join(root, name));
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const manifest = JSON.parse(source("osx/patch.json").toString());
const files = manifest.platforms.osx.files;
const lua = files.find((file: { operation: string }) => file.operation === "modify");
assert.equal(lua.source.path, "hook.json");

// Steam 214351. The player supplies the original bytes at install time.
// The recipe hash pins the entire suffix and this exact prefix length.
const length = 2060056;
const text = textHook().replace(
  "local function renderHebrew",
  () => source("font.lua").toString() + "\nlocal function renderHebrew"
);
checkArtworkReferences(text);
const pack = packImages(join(root, "art"), artwork);
const delta = Buffer.concat([
  source("language.lua"),
  Buffer.from("\n"),
  Buffer.from(packHook(text, pack.ranges)),
  Buffer.from("\n"),
  source("movie-runtime.lua"),
  source("sign.lua"),
]);
const recipe = Buffer.from(
  JSON.stringify({
    schema_version: 1,
    input_sha256: lua.original_sha256,
    output_size: length + delta.length,
    operations: [{ offset: 0, length }, { hex: delta.toString("hex") }],
  })
);

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "images.bin"), pack.bytes);
writeFileSync(join(out, "cues.json"), JSON.stringify(movieCues()));
writeFileSync(join(out, "hook.json"), recipe);

for (const name of ["font.so", "captions.so"]) {
  const args =
    name === "font.so"
      ? ["-undefined", "dynamic_lookup", "-framework", "Cocoa", "font.m"]
      : ["-framework", "Cocoa", "movie-layer.m"];
  execFileSync(
    "clang",
    ["-arch", "x86_64", "-fobjc-arc", "-fblocks", "-bundle", ...args, "-o", join(out, name)],
    { cwd: root, stdio: "inherit" }
  );
}

const original = process.argv[2];
for (const file of files) {
  const name = file.source.path;
  const digest = hash(readFileSync(join(out, name)));
  if (name === "hook.json" && original) {
    const base = readFileSync(original);
    assert.equal(hash(base), lua.original_sha256);
    assert.equal(base.length, length);
    lua.installed_sha256 = hash(Buffer.concat([base, delta]));
    lua.source.sha256 = digest;
  } else if (name === "font.so" || name === "captions.so" || (original && name === "cues.json")) {
    // Clang/SDK versions affect Mach-O bytes. Only update the staged manifest.
    file.source.sha256 = file.installed_sha256 = digest;
  } else {
    assert.equal(digest, file.source.sha256, "Unpinned input: " + name);
  }
}
writeFileSync(join(out, "patch.json"), JSON.stringify(manifest, null, 2) + "\n");
execFileSync(
  "bun",
  [
    "../../../kitor/tools/build_patch_packages.ts",
    "--platform",
    "osx",
    "--output",
    "dist",
    "dist/osx/patch.json",
  ],
  { cwd: root, stdio: "inherit" }
);
