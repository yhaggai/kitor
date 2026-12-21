import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as fk from "fontkit";
import ot from "opentype.js";
import translations from "./he.json" with { type: "json" };
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../sq6/he/patch.json", import.meta.url));

const root = "preview/overlay/OpenRoads_Data/";
const source = readFileSync(process.argv[2] + "/OpenRoads_Data/resources.assets");
if (
  createHash("sha256").update(source).digest("hex") !==
  "50c10924199f239e95ba67ad47061706b909c2825985df0247b7535408843def"
)
  throw Error("Unknown build");
const font = fk.openSync("../../sq6/he/fonts/NotoSansHebrew.ttf") as fk.Font;
const glyphs = [new ot.Glyph({ name: ".notdef", advanceWidth: 500, path: new ot.Path() })];
const map = new Map<string, string>();
function cluster(s: string) {
  if (map.has(s)) return map.get(s)!;
  const unicode = s.length === 1 ? s.charCodeAt(0) : 0xe100 + map.size;
  const run = font.layout(s.normalize("NFD"));
  const path = new ot.Path();
  let pen = 0;
  for (const [i, g] of run.glyphs.entries()) {
    if (!g.id) throw Error(s);
    const pos = run.positions[i];
    for (const cmd of g.path.commands) {
      const pts = cmd.args.map((v, j) => v + (j % 2 ? pos.yOffset : pen + pos.xOffset));
      const op = cmd.command;
      if (op === "closePath") path.close();
      else if (op === "quadraticCurveTo") path.quadTo(pts[0], pts[1], pts[2], pts[3]);
      else if (op === "bezierCurveTo") path.curveTo(pts[0], pts[1], pts[2], pts[3], pts[4], pts[5]);
      else path[op](pts[0], pts[1]);
    }
    pen += pos.xAdvance;
  }
  glyphs.push(
    new ot.Glyph({ name: "uni" + unicode.toString(16), unicode, advanceWidth: pen, path })
  );
  map.set(s, String.fromCharCode(unicode));
  return map.get(s)!;
}
for (const c of readFileSync("FontHook.cs", "utf8").match(/baseChars = "([^"]+)"/)![1]) cluster(c);
function display(line: string) {
  const units = line.match(/<\/?i>|[א-ת][\u0591-\u05c7]*|[?!]+|./gu)!;
  return units
    .reverse()
    .map((u) =>
      u === "<i>"
        ? "</i>"
        : u === "</i>"
          ? "<i>"
          : u === "("
            ? ")"
            : u === ")"
              ? "("
              : /^[א-ת]/.test(u)
                ? cluster(u)
                : u
    )
    .join("");
}
function encode(s: string) {
  const size = Buffer.byteLength(s);
  const buf = Buffer.alloc((size + 7) & ~3);
  buf.writeUInt32LE(size);
  buf.write(s, 4);
  return buf;
}
let p = 69;
for (let i = 0; i < source.readUInt32LE(65); i++)
  p += 23 + (source.readInt32LE(p) === 114 ? 16 : 0);
const n = source.readUInt32LE(p);
p = (p + 7) & ~3;
const start = Number(source.readBigUInt64BE(32));
const header = Buffer.from(source.subarray(0, start));
const parts = [header];
let cursor = start,
  total = 0;
const report = [];
for (let i = 0; i < n; i++, p += 24) {
  const a = start + Number(source.readBigUInt64LE(p + 8));
  let data = source.subarray(a, a + source.readUInt32LE(p + 16));
  for (const [table, terms] of Object.entries(translations)) {
    const name = encode("I2_" + table);
    if (!data.subarray(28, 28 + name.length).equals(name)) continue;
    const rows = JSON.parse(readFileSync("preview/" + table + ".json", "utf8")) as {
      id: string;
      en: string;
    }[];
    for (const [id, he] of Object.entries(terms)) {
      const en = rows.find((x) => x.id === id)!.en;
      const key = encode(id);
      const offset = data.indexOf(key) + key.length + 8;
      const original = encode(en);
      if (!data.subarray(offset, offset + original.length).equals(original)) throw Error(id);
      const visual = he.split("\n").map(display).join("\n");
      report.push({ table, id, en, he, visual });
      data = Buffer.concat([
        data.subarray(0, offset),
        encode(visual),
        data.subarray(offset + original.length),
      ]);
      total++;
    }
  }
  const pad = (8 - (cursor % 8)) % 8;
  parts.push(Buffer.alloc(pad), data);
  cursor += pad;
  header.writeBigUInt64LE(BigInt(cursor - start), p + 8);
  header.writeUInt32LE(data.length, p + 16);
  cursor += data.length;
}
if (total !== Object.values(translations).reduce((n, t) => n + Object.keys(t).length, 0))
  throw Error("Incomplete");
header.writeBigUInt64BE(BigInt(cursor), 24);
writeFileSync(root + "resources.assets", Buffer.concat(parts));
const output = new ot.Font({
  familyName: "Kitor Roads",
  styleName: "Regular",
  unitsPerEm: font.unitsPerEm,
  ascender: font.ascent,
  descender: font.descent,
  glyphs,
});
writeFileSync(root + "KitorHebrew.ttf", Buffer.from(output.toArrayBuffer()));
writeFileSync(root + "KitorClusters.txt", [...map.values()].join(""));
writeFileSync("preview/map.json", JSON.stringify([...map]));
writeFileSync("preview/report.json", JSON.stringify(report, null, 2));
console.log(total, map.size);
