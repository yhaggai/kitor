import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { encode, fields, objects, rebuild } from "../../truberbrook/he/unity.ts";
import { extendFonts } from "./atlas.ts";
import { documents } from "./documents.ts";
import { displayText, wrapHebrew } from "./glyph.ts";

const docs = documents(process.argv[2]);
const readable = new Set(docs.map((d) => d.body).filter(Boolean));
const source = readFileSync(process.argv[2] + "/resources.assets");
const changes = new Map<number, Buffer>();
const catalog = readFileSync(new URL("catalog.csv", import.meta.url));
const rows: string[][] = parse(catalog, { from_line: 2 });
const preserved: string[][] = parse(readFileSync(new URL("preserved.csv", import.meta.url)), {
  from_line: 2,
});
const unchanged = new Set(
  preserved.map(([id, reason]) => {
    assert(reason.trim(), id);
    return id;
  })
);
assert.equal(unchanged.size, preserved.length);
const scenes = new Map<string, Map<string, string>>();
const ids = new Map<string, string>();
function controls(text: string) {
  return (text.match(/<\/?[a-z]+(?:=[^>]*)?>|\[\w+\]|\{\d+\}/gi) ?? []).sort();
}

for (const [locations, scene, english, hebrew] of rows) {
  if (unchanged.delete(locations.split(" ")[0])) assert.equal(hebrew, english, locations);
  else assert(/[א-ת]/u.test(hebrew), scene + " missing Hebrew " + locations);
  // Preserve the English acrostic in the handwritten book.
  const book = locations.startsWith("458:1240 ");
  const body = book ? english.slice(english.indexOf("twelfth year")) : "";
  if (book) {
    assert(hebrew);
    assert.equal(
      Array.from(body.matchAll(/<i>(.)<\/i>/g), (m) => m[1]).join(""),
      "firewatchgamecomdataclientjpg"
    );
  }
  if (hebrew) {
    // Keep geresh inside loanwords such as גִּ׳ין. A vowel on one word
    // must not mask another completely unpointed word in the same row.
    for (const word of hebrew.match(/[א-ת׳״\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]+/gu) ?? []) {
      if (word === "ד״ר" || word === "נ״ב") continue;
      if (/[א-ת].*[א-ת]/u.test(word)) {
        assert(/[\u05b0-\u05bb\u05c7]|וּ/u.test(word), locations + " missing vowel in " + word);
      }
    }
    assert.deepEqual(
      controls(hebrew),
      controls(english.slice(0, english.length - body.length)),
      locations
    );
    const numbers = /\d+(?:\.\d+)*/g;
    assert.deepEqual(hebrew.match(numbers)?.sort(), english.match(numbers)?.sort(), locations);
    const breaks = /\r\n|[\r\n\t]/g;
    assert.deepEqual(hebrew.match(breaks), english.match(breaks), locations);
  }
  const values = scenes.get(scene) ?? new Map<string, string>();
  assert(!values.has(english));
  const prologue = /(?:^| )353:(?:70[6-9]|7[1-9]\d|8[0-2]\d|83[0-7])(?: |$)/.test(locations);
  const display = displayText(english, hebrew);
  values.set(
    english,
    book
      ? wrapHebrew(display, 2200) + "\n\n" + body
      : prologue && display
        ? wrapHebrew(display)
        : scene === "localization" && readable.has(english) && display && !display.includes("<")
          ? wrapHebrew(display, 2200)
          : display || english
  );
  scenes.set(scene, values);
  for (const location of locations.split(" ")) {
    assert(!ids.has(location));
    ids.set(location, JSON.stringify([scene, english]));
  }
}
assert.equal(unchanged.size, 0, "Unknown preserved IDs");
const pending = new Set(scenes.keys());
const list = objects(source);
const label = "עברית";
const texts = [label, ...rows.map((row) => displayText(row[2], row[3]))];
const visual = extendFonts(list, changes, texts);
// Unity 2017 builds the dropdown from this UTF-16 literal. Keep its heap
// footprint and the separate .es resource suffix intact.
const assemblyName = "/Managed/Assembly-CSharp.dll";
const assembly = readFileSync(process.argv[2] + assemblyName);
const spanish = Buffer.from("Spanish", "utf16le");
const offset = assembly.indexOf(spanish);
assert(offset > 0 && offset === assembly.lastIndexOf(spanish));
assert.equal(assembly[offset - 1], spanish.length + 1);
assert.equal(assembly.toString("utf16le", offset + 16, offset + 52), "Simplified Chinese");
assert(assembly.includes(Buffer.from(".es", "utf16le")));
const replacement = Buffer.from(" " + visual(label) + " ", "utf16le");
assert.equal(replacement.length, spanish.length);
replacement.copy(assembly, offset);
assembly[offset + replacement.length] = 1;
// vgLocalizedData.ReadFromFile builds Resources.Load paths from the display
// name. Redirect the resource index while preserving each original PPtr.
const managers = readFileSync(process.argv[2] + "/globalgamemanagers");
const index = objects(managers).filter((entry) => entry.type === 147);
assert.equal(index.length, 1);
const { data: directory, id: directoryId } = index[0];
const chunks = [directory.subarray(0, 4)];
const paths: [string, Buffer][] = [];
const mapped = new Set<number>();
let pos = 4;
for (let i = 0; i < directory.readUInt32LE(0); i++) {
  const [path] = fields(directory, pos, 1);
  pos += encode(path).length;
  const pointer = directory.subarray(pos, pos + 12);
  pos += 12;
  const prefix = "localizeddata/spanish/";
  if (path.startsWith(prefix)) {
    const id = Number(pointer.readBigInt64LE(4));
    assert(id >= 879 && id <= 983 && !mapped.has(id));
    mapped.add(id);
    paths.push([
      "localizeddata/" + replacement.toString("utf16le") + "/" + path.slice(prefix.length),
      pointer,
    ]);
  } else paths.push([path, pointer]);
}
assert.equal(mapped.size, 105);
assert.equal(paths.length, directory.readUInt32LE(0));
// Unity uses binary search over the ordered resource map.
paths.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
for (const [path, pointer] of paths) chunks.push(encode(path), pointer);
chunks.push(directory.subarray(pos));
writeFileSync(
  process.argv[3] + "/globalgamemanagers",
  rebuild(managers, new Map([[directoryId, Buffer.concat(chunks)]])),
  { flag: "wx" }
);
for (const { id, type, data } of list) {
  if (type !== 114 || data.readInt32LE(20) !== 877) continue;
  const [scene] = fields(data, 28, 1);
  const start = 32 + encode(scene).length;
  const count = data.readUInt32LE(start - 4);
  const entries = fields(data, start, count * 2);
  assert.equal(entries.length, count * 2);
  const ordered = new Set<string>();
  for (let index = 0; index < count; index++) {
    const key = entries[index * 2];
    const location = id + ":" + index;
    assert.equal(ids.get(location), JSON.stringify([scene, key]));
    ids.delete(location);
    ordered.add(key);
  }
  if (id < 879 || id > 983) continue;
  assert(pending.delete(scene));
  const values = scenes.get(scene)!;
  for (const key of values.keys()) ordered.add(key);
  const header = Buffer.from(data.subarray(0, start));
  header.writeUInt32LE(ordered.size, start - 4);
  const chunks = [header];
  for (const key of ordered) {
    const rendered = visual(values.get(key)!).replaceAll("\u200e", "");
    if (key.includes(".357 Magnum")) assert(rendered.includes(".357"), scene + " lost caliber");
    assert.deepEqual(controls(rendered), controls(key), scene + ": " + key);
    for (const code of key.match(/\b\d+(?:-\d+)+\b/g) ?? []) {
      assert(rendered.includes(code), scene + " lost or reordered " + code);
    }
    chunks.push(encode(key), encode(rendered));
  }
  changes.set(id, Buffer.concat(chunks));
}
const main = scenes.get("localization")!;
for (const { file, id, title, subtitle, body } of docs) {
  for (const [field, text] of Object.entries({ title, subtitle, body })) {
    if (!text) continue;
    const location = file + ":" + id + ":" + field;
    assert(main.get(text)?.trim(), location + " untranslated");
    if (ids.has(location)) {
      assert.equal(ids.get(location), JSON.stringify(["localization", text]));
      ids.delete(location);
    }
  }
}
assert.equal(ids.size, 0);
assert.equal(pending.size, 0);
assert.equal(changes.size, 120);
const output = rebuild(source, changes);
writeFileSync(process.argv[3] + "/resources.assets", output, { flag: "wx" });
for (const [file, count] of [
  ["sharedassets1.assets", 6],
  ["sharedassets2.assets", 18],
] as const) {
  const raw = readFileSync(process.argv[2] + "/" + file);
  const updates = new Map<number, Buffer>();
  extendFonts(objects(raw), updates, texts);
  assert.equal(updates.size, count);
  writeFileSync(process.argv[3] + "/" + file, rebuild(raw, updates), { flag: "wx" });
}
mkdirSync(process.argv[3] + "/Managed", { recursive: true });
writeFileSync(process.argv[3] + assemblyName, assembly, { flag: "wx" });
console.log(
  rows.length,
  "rows,",
  rows.filter((row) => /[א-ת]/u.test(row[3])).length,
  "Hebrew drafts"
);
