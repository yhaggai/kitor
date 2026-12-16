import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import ot from "opentype.js";

const dir = "preview/dialogue/open-roads/he/preview/";
const assets = readFileSync(process.argv[2] + "/OpenRoads_Data/resources.assets");
if (
  createHash("sha256").update(assets).digest("hex") !==
  "50c10924199f239e95ba67ad47061706b909c2825985df0247b7535408843def"
)
  throw Error("Unknown game");
const [regular, bold] = [27057364, 27514800].map((offset) =>
  ot.parse(
    Uint8Array.from(assets.subarray(offset, offset + assets.readUInt32LE(offset - 4))).buffer
  )
);
console.log(regular.names.fontSubfamily.en, bold.names.fontSubfamily.en);
const he = ot.parse(
  Uint8Array.from(readFileSync(dir + "overlay/OpenRoads_Data/KitorHebrew.ttf")).buffer
);
const thin = ot.parse(Uint8Array.from(readFileSync(dir + "thin.ttf")).buffer);
const map: [string, string][] = JSON.parse(readFileSync(dir + "map.json", "utf8"));
const rows: { id: string; en: string; visual: string }[] = JSON.parse(
  readFileSync(dir + "report.json", "utf8")
);
mkdirSync("font-review", { recursive: true });
function page(w: number, h: number) {
  const canvas = createCanvas(w, h);
  const c = canvas.getContext("2d");
  c.fillStyle = "#fffcf6";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#172a38";
  const guide = (x: number, y: number, length: number) => {
    c.fillStyle = "#bdd0db";
    c.fillRect(x, y, length, 1);
    c.fillStyle = "#172a38";
  };
  function draw(face: ot.Font, s: string, x: number, y: number, size: number) {
    const g = face.charToGlyph(s);
    if (!g.index) throw Error("missing " + s);
    c.fill(new Path2D(g.getPath(x, y, size).toPathData(3)));
    return ((g.advanceWidth ?? 0) * size) / face.unitsPerEm;
  }
  return { canvas, c, guide, draw };
}
{
  const { canvas, c, guide, draw } = page(1240, 414);
  c.font = "bold 18px sans-serif";
  c.fillText("Open Roads   /   Offline font preview    •    40 px", 24, 32);
  c.font = "16px sans-serif";
  c.fillText("Original  /  Bookmania", 160, 74);
  c.fillText("Hebrew  /  Noto Sans Hebrew", 900, 74);
  c.fillText("Previous  /  Thin", 554, 74);
  for (const [i, id] of ["OPT_NewGame", "OPT_Continue", "lORXS", "OPT_Options"].entries()) {
    const face = i === 3 ? bold : regular;
    const row = rows.find((r) => r.id === id)!;
    const y = 128 + i * 68;
    guide(154, y, 1040);
    c.fillText(face.names.fontSubfamily.en, 24, y);
    let x = 160;
    for (const ch of row.en) x += draw(face, ch, x, y, 40);
    if (i === 3) {
      c.fillText("Pending", 900, y - 5);
      continue;
    }
    x = 554;
    for (const ch of row.visual) x += draw(thin.charToGlyphIndex(ch) ? thin : face, ch, x, y, 40);
    x = 900;
    for (const ch of row.visual) x += draw(he.charToGlyphIndex(ch) ? he : face, ch, x, y, 40);
  }
  c.fillText("Italic and bold italic pending    /    Hebrew uses precomposed clusters", 24, 392);
  writeFileSync("font-review/comparison.jpg", canvas.toBuffer("image/jpeg", 96));
}
const bounds = [];
for (let start = 0; start < map.length; start += 100) {
  const { canvas, c, guide, draw } = page(1040, 960);
  c.textAlign = "center";
  for (const [i, [logical, ch]] of map.slice(start, start + 100).entries()) {
    const x = (i % 10) * 104 + 52,
      y = Math.floor(i / 10) * 96 + 53;
    const g = he.charToGlyph(ch);
    const box = g.getBoundingBox();
    const code = (s: string) => s.charCodeAt(0).toString(16).toUpperCase();
    bounds.push({ logical, code: code(ch), ...box });
    guide(x - 47, y, 94);
    guide(x - 47, y - (he.charToGlyph("ב").getBoundingBox().y2 * 46) / he.unitsPerEm, 94);
    draw(he, ch, x - ((box.x1 + box.x2) * 23) / he.unitsPerEm, y, 46);
    c.font = "11px sans-serif";
    c.fillText("U+" + code(ch), x, y + 28);
    c.fillText([...logical].map(code).join("+"), x, y + 40);
  }
  writeFileSync("font-review/sheet-" + (start / 100 + 1) + ".png", canvas.toBuffer("image/png"));
}
writeFileSync(
  "font-review/bounds.json",
  JSON.stringify({ unitsPerEm: he.unitsPerEm, bounds }, null, 2) + "\n"
);
