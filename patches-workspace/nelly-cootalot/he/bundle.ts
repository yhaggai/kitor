import { strict as assert } from "node:assert";
import { existsSync, realpathSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { type Asset, Bundle, digest, originalBundle, rebuild } from "./compact";
import { replaceCues, translations } from "./commentary";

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

const temp = destination + ".building";
writeFileSync(temp, rebuild(bundle, updates), { flag: "wx" });
const check = new Bundle(readFileSync(temp));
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
