import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { translation } from "./catalog.ts";

const win = process.env.KITOR_FIRST_TREE_WINDOWS_ROOT;
const data = win
  ? win + "/TheFirstTree_Data"
  : homedir() +
    "/Library/Application Support/Steam/steamapps/common/The First Tree/TheFirstTree.app/Contents/Resources/Data";
if (win)
  assert.deepEqual(
    readFileSync(data + "/StreamingAssets/subtitles_en.xml"),
    readFileSync("subtitles_en.xml")
  );
mkdirSync("out", { recursive: true });
const ui: {
  key: string;
  owner: number;
  en: string;
  siblings: number[];
  font: number;
  size: number;
  style: number;
}[] = [];
for (let scene = 0; scene <= 8; scene++) {
  const file = "level" + scene;
  const b = readFileSync(data + "/" + file);
  assert.equal(b.readUInt32BE(8), 17);
  const start = b.readUInt32BE(12);
  let p = b.indexOf(0, 20) + 5;
  assert.equal(b[p++], 0);
  const int = () => {
    p += 4;
    return b.readInt32LE(p - 4);
  };
  const types = Array.from({ length: int() }, () => {
    const id = int();
    p += 19 + (id === 114 ? 16 : 0);
    return id;
  });
  const count = int();
  const objects = [];
  for (let i = 0; i < count; i++) {
    p = (p + 3) & ~3;
    const id = Number(b.readBigInt64LE(p));
    p += 8;
    const offset = start + int(),
      length = int(),
      type = types[int()];
    assert(offset + length <= b.length);
    if (type !== 114) continue;
    const raw = b.subarray(offset, offset + length);
    const owner = Number(raw.readBigInt64LE(4)),
      script = Number(raw.readBigInt64LE(20));
    objects.push({ id, owner, script, raw });
  }
  for (const { id, owner, script, raw } of objects) {
    if (script !== 2145 && script !== 2146) continue;
    const n = raw.readInt32LE(252);
    assert.equal((256 + n + 3) & ~3, raw.length);
    const en = raw.toString("utf8", 256, 256 + n);
    const siblings = objects
      .filter((o) => o.owner === owner && o.script !== script)
      .map((o) => o.script);
    ui.push({
      key: file + "/" + id,
      owner,
      en,
      siblings,
      font: Number(raw.readBigInt64LE(200)),
      size: raw.readInt32LE(208),
      style: raw.readInt32LE(212),
    });
  }
}
const reference: typeof ui = JSON.parse(readFileSync("ui-source.json", "utf8"));
// Unity renumbers objects per platform. Runtime labels are looked up by English text.
if (win) {
  const signature = (items: typeof ui) =>
    items.map(({ key, owner, ...props }) => JSON.stringify([key.split("/")[0], props])).sort();
  assert.deepEqual(signature(ui), signature(reference), "Windows scene labels or styles changed");
} else assert.deepEqual(ui, reference, "Scene inventory differs from build 4680982");
writeFileSync("out/ui.json", JSON.stringify(ui, null, 2));
console.log(ui.length);
const translations = new Map<string, string>();
for (const row of readFileSync("ui.tsv", "utf8").trimEnd().split(/\r?\n/)) {
  const [key, , ...rest] = row.split("\t");
  const item = reference.find((x) => x.key === key);
  assert(item && !rest.length && !translations.has(item.en), key);
  const value = translation(key, "UI", item.en);
  const he = value
    .replaceAll("\\s{5}", "     ")
    .replaceAll("\\s{6}", "      ")
    .replaceAll("\\n", "\n");
  assert(/[\u05b0-\u05bb]/.test(he), key);
  assert.equal(he.split("\n").length, item.en.split("\n").length, key);
  if (item.en.includes("Y-AXIS")) assert(he.endsWith(" Y"), key);
  for (const token of [
    "L3",
    "http://www.thefirsttree.com",
    "Freepik.com",
    "Freesound.org",
    "Musicbed",
    "Pond5",
    "{version}",
    "JoyCon",
    "JOY-CON™",
    "     ",
  ])
    assert.equal(item.en.includes(token), he.includes(token), key + " " + token);
  translations.set(item.en, he);
}
const catalog = reference.map((item) => ({ ...item, he: translations.get(item.en) ?? null }));
writeFileSync("out/ui-catalog.json", JSON.stringify(catalog, null, 2));
console.log(catalog.filter((x) => x.he).length, "translated UI components");
