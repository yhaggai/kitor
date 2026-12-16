import { readFileSync } from "node:fs";
import { visual } from "./extend.ts";
import { clusters, split } from "./glyph.ts";
import { objects } from "./unity.ts";

const root = process.argv[2];
if (!root) throw Error("Specify probe directory");
const path = root + "/TruberHE.app/Contents/Resources/Data/sharedassets0.assets";
const assets = objects(readFileSync(path));
const font = assets.find((e) => e.id === 40)!.data;
const texture = assets.find((e) => e.id === 19)!.data;
const width = texture.readInt32LE(52),
  height = texture.readInt32LE(56);
const available = new Set<number>();
const occupied = new Uint8Array(width * height);
for (let i = 0; i < font.readInt32LE(200); i++) {
  const offset = 204 + i * 36;
  const code = font.readInt32LE(offset);
  if (available.has(code)) throw Error("Repeated slot " + code);
  available.add(code);
  if (code < 0xe000 || code > 0xf8ff) continue;
  const [x, y, w, h] = [4, 8, 12, 16].map((k) => font.readFloatLE(offset + k)) as [
    number,
    number,
    number,
    number,
  ];
  if (
    x < 7 ||
    y < 2055 ||
    w <= 0 ||
    h <= 0 ||
    x + w + 7 > width ||
    y + h + 7 > height ||
    font.readFloatLE(offset + 28) <= 0
  )
    throw Error("Bounds " + code);
  for (let j = y - 7; j < y + h + 7; j++)
    for (let k = x - 7; k < x + w + 7; k++) {
      const p = j * width + k;
      if (occupied[p]) throw Error("Overlap " + code);
      occupied[p] = 1;
    }
}
const dialogue: { name: string; he: string | null; choice: string | null }[] = JSON.parse(
  readFileSync("dialogue-by-id.json", "utf8")
);
const ui: { key: string; he: string }[] = JSON.parse(readFileSync("ui-by-id.json", "utf8"));
const corpus = [
  ...dialogue.flatMap(({ name, he, choice }) => [
    { key: name, he },
    { key: name + " preview", he: choice },
  ]),
  ...ui,
  { key: "language", he: "עִבְרִית" },
];
let checked = 0;
for (const { key, he } of corpus) {
  if (!he) continue;
  const display = visual(he);
  for (const c of display)
    if (c !== "\n" && !available.has(c.charCodeAt(0))) throw Error(key + " missing " + c);
  if ([...display].length !== split(he).length) throw Error(key + " length");
  if (/^\d[\d ]*$/.test(he) && display !== he) throw Error(key + " digit order");
  if (he.startsWith("[") && he.endsWith("]") && !(display.startsWith("[") && display.endsWith("]")))
    throw Error(key + " brackets");
  checked++;
}
console.log({ width, height, clusters: clusters.length, checked });
