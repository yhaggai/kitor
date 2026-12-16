import { strict as assert } from "node:assert";
import { existsSync, realpathSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { type Asset, type ResourceEdit, Bundle, digest, originalBundle, rebuild } from "./compact";
import { replaceCues, translations } from "./commentary";
import { localizeBoard } from "./board";
import { localizeNoticeboard } from "./noticeboard";
import { localizeSigns } from "./signs";
import { localizeResources } from "./resources";

const source = realpathSync(process.argv[2]);
const destination = resolve(process.argv[3]);
mkdirSync(dirname(destination), { recursive: true });
const target = existsSync(destination) ? realpathSync(destination) : destination;
assert.notEqual(source.toLowerCase(), target.toLowerCase(), "Use an isolated destination");
const stage = join(import.meta.dir, "stage");
const bytes = readFileSync(source);
assert.equal(digest(bytes), originalBundle, "Expected Steam build 20382796");
const bundle = new Bundle(bytes);
const updates = new Map<Asset, Buffer>();
const expected = new Map<number, Buffer>();
const files = new Map<string, Buffer>();
const cues = translations();
const subtitles = join(dirname(destination), "HebrewCommentary");
for (const asset of bundle.assets()) {
  const { id, name, content } = asset;
  if (asset.font) {
    assert(content.equals(readFileSync(join(stage, id+".orig"))), name);
    updates.set(asset, readFileSync(join(stage, id+".ttf")));
  } else if (id === 533) {
    assert.equal(name, "Dialogues4");
    assert(content.equals(readFileSync(join(import.meta.dir,"english.tsv"))));
    updates.set(asset, readFileSync(join(stage, "Dialogues4.tsv")));
  } else {
    assert(name.endsWith("_sub") && basename(name) === name);
    files.set(join(subtitles, name+".ass"), Buffer.from(replaceCues(content.toString("utf8"), id, cues)));
  }
  expected.set(id, updates.get(asset) ?? content);
}
assert.equal(files.size, 43);
assert.equal(expected.size, 56);

const resources: ResourceEdit[] = [];
function texture(name: string, offset: number, length: number, localize: (source: Buffer) => Buffer) {
  const source = bundle.resource(name, offset, length);
  const data = localize(Buffer.from(source));
  assert.equal(data.length, length, name);
  assert(!data.equals(source), "No texture changes in " + name);
  resources.push({ name, offset, data });
}

// Offsets are relative to each resource stream in Steam build 20382796.
texture("sharedassets35.assets.resS", 4194304, 4194304, localizeBoard);
texture("sharedassets37.assets.resS", 0, 2097152, localizeNoticeboard);
for (const [id, offset] of [[4, 0x22c00e0], [24, 0], [26, 0], [38, 2097152]] as const) {
  texture(`sharedassets${id}.assets.resS`, offset, 4194304, data => localizeSigns(data, id));
}
texture("resources.assets.resS", 0, 157305680, localizeResources);

const temp = destination + ".building";
writeFileSync(temp, rebuild(bundle, updates, resources), { flag: "wx" });
const check = new Bundle(readFileSync(temp));
for (const { name, offset, data } of resources) {
  assert(check.resource(name, offset, data.length).equals(data), name);
}
for (const asset of check.assets()) {
  assert(expected.get(asset.id)?.equals(asset.content), asset.name);
  expected.delete(asset.id);
}
assert.equal(expected.size, 0);
mkdirSync(subtitles, {recursive:true});
for (const [path, data] of files) {
  writeFileSync(path, data);
  assert(data.equals(readFileSync(path)), path);
}
renameSync(temp, destination);
console.log("Verified", destination, digest(check.data));
