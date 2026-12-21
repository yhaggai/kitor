/** Build guarded native reconstruction recipes, with no installer-side codec dependency. */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Bundle, digest, originalBundle } from "./compact";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(
  new URL("./patch.json", import.meta.url),
  new URL("../../day-of-the-tentacle-remastered/he/patch.json", import.meta.url)
);

const version = "0.1.0-beta.1";
const originals = new Map([
  ["data.unity3d", originalBundle],
  ["Managed/UnityEngine.UI.dll", "953348760573e70c5d04783bcaa91c64f08374171e406905fa3b506f756d195e"],
  ["Managed/Assembly-CSharp.dll", "7a60c75b762534320e048ac6ed152fde3b031cb0c3583be3619c16ca1b1d8cad"],
]);

type Match = [position: number, offset: number, length: number];
type Operation = { hex: string } | { offset: number; length: number };

function* bundleMatches(original: Buffer, installed: Buffer): Generator<Match> {
  const index = new Map(new Bundle(original).blocks.map(b => [digest(b.bytes), b.pos]));
  for (const block of new Bundle(installed).blocks) {
    const offset = index.get(digest(block.bytes));
    if (offset !== undefined) yield [block.pos, offset, block.bytes.length];
  }
}

// Cecil rewrites metadata and shifts unchanged IL ranges.
function* assemblyMatches(original: Buffer, installed: Buffer): Generator<Match> {
  const stride = 16;
  const offsets = new Map<string, number>();
  for (let i=0; i<original.length-stride; i+=stride) {
    offsets.set(original.toString("hex", i, i+stride), i);
  }
  let pos = 0;
  while (pos + stride <= installed.length) {
    const offset = offsets.get(installed.toString("hex", pos, pos+stride));
    if (offset === undefined) {
      pos++;
      continue;
    }
    let length = stride;
    while (offset+length < original.length && pos+length < installed.length &&
      original[offset+length] === installed[pos+length]) length++;
    yield [pos, offset, length];
    pos += length;
  }
}

function recipe(original: Buffer, installed: Buffer, matches: Generator<Match>) {
  const operations: Operation[] = [];
  let end = 0;
  for (const [pos, offset, length] of matches) {
    if (pos > end) operations.push({ hex: installed.toString("hex", end, pos) });
    const prev = operations.at(-1);
    if (prev && "offset" in prev && prev.offset + prev.length === offset) prev.length += length;
    else operations.push({ offset, length });
    end = pos + length;
  }
  if (end < installed.length) operations.push({ hex: installed.toString("hex", end) });
  const result = { schema_version: 1, input_sha256: digest(original), output_size: installed.length, operations };
  const data = Buffer.from(JSON.stringify(result) + "\n");
  assert(data.length <= 16 * 1024 ** 2 && operations.length <= 200_000, "Native recipe limits exceeded");
  return data;
}

const [game, stage, option, bundle] = process.argv.slice(2);
assert(game && stage && (!option || (option === "--bundle" && bundle)), "package.ts GAME STAGE [--bundle FILE]");
const folder = join(stage, "Nelly_Data");
const subs = readdirSync(join(folder,"HebrewCommentary")).filter(s => s.endsWith(".ass"))
  .sort((a,b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() === b.toLowerCase() ? 0 : 1);
assert.equal(subs.length, 43);
const additions = ["Managed/NellyHebrew.dll", "clusters.tsv", "labels.tsv", ...subs.map(s => "HebrewCommentary/" + s)];
const files = [...originals.keys(), ...additions].map(name => {
  const path = "Nelly_Data/" + name;
  const installed = readFileSync(bundle && name === "data.unity3d" ? bundle : join(stage,path));
  const original_sha256 = originals.get(name);
  const originalPath = join(game, path);
  const asset = original_sha256 ? "recipes/" + basename(name) + ".json" : "payload/" + name;
  let data = installed;
  if (original_sha256) {
    const original = readFileSync(originalPath);
    assert.equal(digest(original), original_sha256, "Expected Steam build 20382796 for " + path);
    const matches = name === "data.unity3d" ? bundleMatches : assemblyMatches;
    data = recipe(original, installed, matches(original, installed));
  } else {
    assert(!existsSync(originalPath), "Expected pristine game without " + path);
  }
  const destination = join(import.meta.dir, asset);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, data);
  const source = original_sha256 ? { kind: "reconstruct", input: path } : { kind: "copy" };
  return {
    path, installed_sha256: digest(installed), operation: original_sha256 ? "modify" : "create",
    original_sha256, source: { ...source, path: asset, sha256: digest(data) },
  };
});

const manifest = {
  schema_version: 1, scummvm_id: "nelly-cootalot", language: "he", version, release_revision: 1,
  filename: "nelly-cootalot-he-" + version + "-windows.zip", platforms: { windows: { files } },
};
writeFileSync(join(import.meta.dir, "patch.windows.candidate.json"), JSON.stringify(manifest, null, 2) + "\n");
