import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import opentype from "opentype.js";
import { catalog } from "./catalog.ts";

const [cleanPath, archivePath, dictionaryPath] = process.argv.slice(2);
if (!dictionaryPath) {
  throw Error("Usage: node menu-fit.ts clean-ac2game.dat patched-ac2game.dat Hebrew.tra");
}
const clean = fs.readFileSync(cleanPath);
assert.equal(
  createHash("sha256").update(clean).digest("hex"),
  "1e58f35712671896946d6e8d874d96a1c32194ed0604e77244bc428f6c823227"
);
const patched = fs.readFileSync(archivePath);

// AGS 3.6.1.35, GameSetupStruct::read_font_infos. Each record starts with
// flags and size, then carries outline, Y offset and line spacing.
const fontTable = 5_141_563;
const fontSlot = 8;
const size = clean.readUInt32LE(fontTable + 20 * fontSlot + 4);
assert.equal(size, 10);
const fontName = "agsfnt8.ttf";
const directoryEntry = patched.indexOf(fontName);
assert.equal(patched[directoryEntry + fontName.length], 0);
const offset = Number(patched.readBigUInt64LE(directoryEntry + fontName.length + 2));
const length = Number(patched.readBigUInt64LE(directoryEntry + fontName.length + 10));
const font = opentype.parse(Uint8Array.from(patched.subarray(offset, offset + length)).buffer);
const rows = catalog(fs.readFileSync(dictionaryPath));
for (const [control, source] of [
  ["btnNewGame", "New Game"],
  ["btnContinueGame", "Continue"],
  ["btnLoadGame", "Load"],
  ["btnMainOptions", "Options"],
  ["btnMainQuit", "Quit"],
]) {
  const controlOffset = clean.lastIndexOf(control + "\0", 6_429_000);
  assert(controlOffset > 6_428_000, `Missing serialized control ${control}`);
  const width = clean.readUInt32LE(controlOffset - 12);
  assert.equal(width, 80);
  const row = rows.find((row) => row.english === source);
  assert(row, `Missing translated control ${source}`);
  const byteText = Array.from(row.hebrew, (ch) =>
    ch >= "א" && ch <= "ת" ? String.fromCharCode(ch.charCodeAt(0) - 0x5d0 + 224) : ch
  ).join("");
  // Round each advance up to allow for integer raster positioning in AGS.
  const widthBound = Array.from(byteText).reduce((sum, ch) => {
    const glyph = font.charToGlyph(ch);
    return sum + Math.ceil(((glyph.advanceWidth ?? 0) * size) / font.unitsPerEm);
  }, 0);
  assert(widthBound < width, `${control}: ${widthBound}px exceeds ${width}px`);
  console.log(`${control}: ${row.hebrew} · at most ${widthBound}px of ${width}px`);
}
