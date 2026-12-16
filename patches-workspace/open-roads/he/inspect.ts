import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import opentype from "opentype.js";

const assets = readFileSync(process.argv[2] + "/OpenRoads_Data/resources.assets");
if (
  createHash("sha256").update(assets).digest("hex") !==
  "50c10924199f239e95ba67ad47061706b909c2825985df0247b7535408843def"
)
  throw Error("Unexpected resources build");
const hebrew = readFileSync("preview/overlay/OpenRoads_Data/KitorHebrew.ttf");
const font = opentype.parse(Uint8Array.from(hebrew).buffer);
const chars = readFileSync("preview/overlay/OpenRoads_Data/KitorClusters.txt", "utf8");
const bounds = [...chars].map((char) => {
  const glyph = font.charToGlyph(char);
  if (!glyph.index) throw Error("Missing " + char);
  return { char, code: char.charCodeAt(0).toString(16), ...glyph.getBoundingBox() };
});
writeFileSync("preview/bounds.json", JSON.stringify(bounds, null, 2));
if (!GlobalFonts.register(hebrew, "Kitor")) throw Error("Font registration failed");
const canvas = createCanvas(810, 560);
const ctx = canvas.getContext("2d");
ctx.fillStyle = "#fffaf1";
ctx.fillRect(0, 0, 810, 560);
ctx.fillStyle = "#2b3547";
ctx.font = "16px sans-serif";
ctx.fillText("Bookmania  /  English", 145, 29);
ctx.fillText("Noto Sans Hebrew  /  pointed sample", 480, 29);
for (const [index, offset] of [27057364, 27514800].entries()) {
  const english = assets.subarray(offset, offset + assets.readUInt32LE(offset - 4));
  const face = opentype.parse(Uint8Array.from(english).buffer);
  const y = 85 + index * 65;
  ctx.font = "16px sans-serif";
  ctx.fillText(face.names.fontSubfamily.en, 22, y);
  ctx.fill(
    new (await import("@napi-rs/canvas")).Path2D(
      face.getPath("On the road", 145, y, 42).toPathData(3)
    )
  );
  ctx.font = "42px Kitor";
  ctx.fillText("עַל הַדֶּרֶךְ", 484, y);
  if (index) ctx.fillText("עַל הַדֶּרֶךְ", 485.5, y);
}
const cells = [...chars.slice(0, 27), "עַ", "הַ", "דֶּ", "רֶ", "ךְ", "שָׁ", "לֹ", "ם"];
cells.forEach((cell, i) => {
  const x = 16 + (i % 9) * 87,
    y = 240 + Math.floor(i / 9) * 89;
  ctx.fillStyle = "#c9d4d7";
  for (const dy of [0, -26]) ctx.fillRect(x, y + dy, 76, 1);
  ctx.fillStyle = "#2b3547";
  ctx.textAlign = "center";
  ctx.font = "44px Kitor";
  ctx.fillText(
    new Map<string, string>(JSON.parse(readFileSync("preview/map.json", "utf8"))).get(cell) ?? cell,
    x + 38,
    y
  );
  ctx.font = "10px sans-serif";
  ctx.fillText([...cell].map((c) => c.charCodeAt(0).toString(16)).join("+"), x + 38, y + 31);
});
writeFileSync("preview/coverage.png", canvas.toBuffer("image/png"));
console.log(bounds.length, "glyphs");
