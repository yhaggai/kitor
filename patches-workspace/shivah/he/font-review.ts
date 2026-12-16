import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import opentype from "opentype.js";
import fs from "node:fs";
import path from "node:path";

const [originalFile, previousFile, candidateFile, output] = process.argv.slice(2);
if (!output)
  throw Error(
    "Usage: node font-review.ts original.dat previous.dat candidate.dat output-directory"
  );
function entries(file: string) {
  const archive = fs.readFileSync(file);
  const start = archive.indexOf(0, 15) + 1;
  let cursor = start + 4;
  const fonts = new Map<number, Buffer>();
  for (let i = 0; i < archive.readUInt32LE(start); i++) {
    const end = archive.indexOf(0, cursor);
    const name = /^agsfnt(\d+)\.ttf$/i.exec(archive.toString("ascii", cursor, end));
    if (name) {
      const offset = Number(archive.readBigUInt64LE(end + 2));
      const size = Number(archive.readBigUInt64LE(end + 10));
      fonts.set(Number(name[1]), archive.subarray(offset, offset + size));
    }
    cursor = end + 18;
  }
  return fonts;
}
const original = entries(originalFile);
const previous = entries(previousFile);
const candidate = entries(candidateFile);
const slots = [3, 7, 8, 9, 10, 11, 12];
const canvas = createCanvas(1100, 445);
const ctx = canvas.getContext("2d");
ctx.fillStyle = "#15191e";
ctx.fillRect(0, 0, canvas.width, canvas.height);
function label(text: string, x: number, y: number) {
  ctx.fillStyle = "#9bc3da";
  ctx.font = "14px Arial";
  ctx.fillText(text, x, y);
}
label("AGS slot", 20, 28);
label("Original English · 16 px", 130, 28);
label("Previous Hebrew · 16 px", 420, 28);
label("New Hebrew · 16 px", 710, 28);
const hebrew = [..."משחק חדש / אפשרויות / סוף"]
  .reverse()
  .map((letter) =>
    /[א-ת]/.test(letter) ? String.fromCharCode(letter.charCodeAt(0) - 0x5d0 + 224) : letter
  )
  .join("");
fs.mkdirSync(output, { recursive: true });
const metrics = [];
for (const [row, slot] of slots.entries()) {
  const baseline = 75 + row * 54;
  label(String(slot), 21, baseline);
  for (const [column, archive] of [original, previous, candidate].entries()) {
    const font = archive.get(slot);
    if (!font) throw Error("Missing font slot " + slot);
    const family = "Compare" + row + "_" + column;
    if (!GlobalFonts.register(font, family)) throw Error("Could not register " + family);
    const x = 130 + 290 * column;
    ctx.fillStyle = "#526374";
    ctx.fillRect(x, baseline, column === 2 ? 365 : 270, 1);
    ctx.fillStyle = "#fff";
    ctx.font = "16px " + family;
    ctx.fillText(column === 0 ? "New game / Options / Exit" : hebrew, x, baseline);
  }
  const data = candidate.get(slot)!;
  const face = opentype.parse(Uint8Array.from(data).buffer);
  const sheet = createCanvas(864, 340);
  const draw = sheet.getContext("2d");
  draw.fillStyle = "#15191e";
  draw.fillRect(0, 0, sheet.width, sheet.height);
  draw.fillStyle = "#9bc3da";
  draw.font = "14px Arial";
  draw.fillText(`Shivah Hebrew · AGS slot ${slot} · 48 px · body and baseline guides`, 20, 24);
  for (let i = 0; i < 27; i++) {
    const char = String.fromCharCode(i + 224);
    const glyph = face.charToGlyph(char);
    const bounds = glyph.getBoundingBox();
    if (!glyph.index || bounds.x2 <= bounds.x1 || bounds.y2 <= bounds.y1)
      throw Error("Empty Hebrew glyph");
    const code = "U+" + (0x5d0 + i).toString(16).toUpperCase().padStart(4, "0");
    const x = 96 * (i % 9);
    const y = 89 + 100 * Math.floor(i / 9);
    draw.fillStyle = "#526374";
    draw.fillRect(x + 4, y, 86, 1);
    draw.fillRect(
      x + 4,
      y - (face.charToGlyph(String.fromCharCode(224)).getBoundingBox().y2 * 48) / face.unitsPerEm,
      86,
      1
    );
    draw.fillStyle = "#fff";
    draw.font = "48px Compare" + row + "_2";
    draw.fillText(char, x + 22, y);
    draw.font = "13px Arial";
    draw.fillStyle = "#9bc3da";
    draw.fillText(code, x + 18, y + 30);
    metrics.push({ slot, code, bounds, advance: glyph.advanceWidth });
  }
  fs.writeFileSync(path.join(output, `slot-${slot}.png`), sheet.toBuffer("image/png"));
}
fs.writeFileSync(path.join(output, "comparison.png"), canvas.toBuffer("image/png"));
fs.writeFileSync(path.join(output, "glyph-bounds.json"), JSON.stringify(metrics, null, 2) + "\n");
