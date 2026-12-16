import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { translation } from "./catalog.ts";

const read = (file: string) => readFileSync(file, "utf8");
const source = read("subtitles_en.xml");
assert.equal(
  createHash("sha256").update(source).digest("hex"),
  "90894de515a98c4672664f8c8dd3be83996e1e6a5d91b122e371b01780ca9a1a"
);
const pattern =
  /(<subtitle id="([^"]+)" duration="([\d.]+)" style="(joseph|rachel)">)([^<]*)(<\/subtitle>)/g;
const entries = Array.from(source.matchAll(pattern), ([, tag, id, duration, speaker, en]) => ({
  id,
  duration,
  speaker,
  en,
  tag,
}));
assert.equal(entries.length, 96);
assert.equal(new Set(entries.map((e) => e.id)).size, 96);
const he = new Map<string, string>();
for (const { id, speaker, en } of entries) {
  const line = translation(id, speaker, en);
  assert(line && /[\u05b0-\u05bb]/.test(line) && !/[<>&]/.test(line), id);
  he.set(id, line);
}
assert.equal(he.size, entries.length, "Incomplete Hebrew subtitle catalog");
for (const { id, en } of entries) {
  const line = he.get(id);
  assert(line && !/[a-z]/i.test(line), id);
  for (const [name, pointed] of [
    ["Rachel", "רֵייצֶ׳ל"],
    ["Joseph", "ג׳וֹזֶף"],
    ["Siza", "סִיזָה"],
    ["Emerson", "אֶמֶרְסוֹן"],
  ]) {
    if (en.includes(name)) assert(line.includes(pointed), id + " " + name);
  }
  const numericSource = id === "01_item2_02" ? en.replace("4th grade", "") : en;
  if (id === "01_item2_02") assert(line.includes("כִתָּה ד׳"), id);
  assert.deepEqual(line.match(/\d+/g), numericSource.match(/\d+/g), id);
  if (en.includes("make this right")) assert(line.includes("״תְּתַקֵּן אֶת זֶה״"), id);
  assert(
    !/(?:^|[^א-ת\u0591-\u05bd\u05c1\u05c2])[\u05b0-\u05bd\u05c1\u05c2]/u.test(line),
    id + " detached mark"
  );
}
mkdirSync("out", { recursive: true });
const xml = source.replace(
  pattern,
  (_all: string, tag: string, id: string) => tag + he.get(id) + "</subtitle>"
);
writeFileSync("out/subtitles_he.xml", xml);
const reopened = read("out/subtitles_he.xml");
const skeleton = (s: string) => s.replace(pattern, "$1$6");
assert.equal(skeleton(reopened), skeleton(source));
assert.deepEqual(
  Array.from(reopened.matchAll(pattern), (m) => m[5]),
  entries.map((e) => he.get(e.id))
);
writeFileSync(
  "out/inventory.json",
  JSON.stringify(
    entries.map(({ tag, ...e }) => ({ ...e, he: he.get(e.id) ?? null })),
    null,
    2
  )
);
console.log(
  he.size,
  "of",
  entries.length,
  "Hebrew XML SHA256",
  createHash("sha256").update(reopened).digest("hex")
);
