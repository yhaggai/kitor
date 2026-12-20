import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { openSync } from "fontkit";
import { readEntry, withArchive } from "./archive.ts";
import { hebrewSlots } from "./render-hebrew.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../day-of-the-tentacle-remastered/he/patch.json", import.meta.url));

const fontPath = fileURLToPath(
  new URL(
    "../../day-of-the-tentacle-remastered/he/prototype/fonts/NotoSansHebrew.ttf",
    import.meta.url
  )
);
const font = openSync(fontPath).getVariation({ wght: 700 });
const textureHeader = 16;
const glyphRecordSize = 16;
const mappingsAt = 26;
const win1252 = new TextDecoder("windows-1252");

interface Cell {
  width: number;
  height: number;
  pixels: Buffer;
  metrics: Buffer;
}

export function readFontTexture(data: Buffer) {
  const magic = data.toString("ascii", 0, 4);
  const width = data.readUInt16LE(4);
  const height = data.readUInt16LE(6);
  const channels = magic === "FTX2" ? 2 : 1;
  if (
    (magic !== "FTX1" && magic !== "FTX2") ||
    !width ||
    !height ||
    data.readUInt32LE(8) !== width * height * channels ||
    data.readUInt32LE(12) !== data.length - textureHeader
  ) {
    throw new Error("Invalid FTX texture header");
  }
  const pixels = gunzipSync(data.subarray(textureHeader), {
    maxOutputLength: width * height * channels,
  });
  if (pixels.length !== width * height * channels) throw new Error("Invalid FTX texture size");
  return { magic, width, height, channels, pixels };
}

const glyphs = new Map<string, { width: number; pixels: Buffer }>();

function raster(codepoint: number, height: number, channels: number) {
  const key = `${codepoint}/${height}/${channels}`;
  const cached = glyphs.get(key);
  if (cached) return cached;
  const glyph = font.glyphForCodePoint(codepoint);
  const scale = Math.max(3, Math.floor(height * 0.92)) / font.unitsPerEm;
  const padding = Math.max(1, Math.floor(height / 24));
  const bounds = glyph.bbox;
  const ink = Math.ceil((bounds.maxX - bounds.minX) * scale);
  const width = Math.max(2, ink + 2 * padding);
  const inkHeight = (bounds.maxY - bounds.minY) * scale;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const path = new Path2D(glyph.path.toSVG());
  ctx.translate(
    padding - bounds.minX * scale,
    Math.max(padding, (height - inkHeight) / 2) + bounds.maxY * scale
  );
  ctx.scale(scale, -scale);
  ctx.fillStyle = "white";
  ctx.fill(path);
  const light = ctx.getImageData(0, 0, width, height).data;
  ctx.lineWidth = (padding * 2) / scale;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "white";
  ctx.stroke(path);
  const alpha = ctx.getImageData(0, 0, width, height).data;
  const pixels = Buffer.allocUnsafe(width * height * channels);
  for (let i = 0; i < width * height; i++) {
    if (channels === 2) pixels[2 * i] = light[4 * i + 3];
    pixels[i * channels + channels - 1] = alpha[4 * i + 3];
  }
  const result = { width, pixels };
  glyphs.set(key, result);
  return result;
}

export function buildFont(source: Buffer, texture: Buffer) {
  const count = source.readUInt32LE(4);
  const maximum = source.readUInt32LE(8);
  const metricsAt = mappingsAt + (maximum + 1) * 2;
  if (
    source.readUInt32LE(0) !== 5 ||
    ![160, 167].includes(count) ||
    maximum !== 8482 ||
    source.length !== metricsAt + count * glyphRecordSize
  ) {
    throw new Error("Invalid Full Throttle font table");
  }
  const { magic, width, height, channels, pixels } = readFontTexture(texture);
  const extended = Buffer.concat([source, Buffer.alloc(hebrewSlots.length * glyphRecordSize)]);
  const cells: Cell[] = [];
  for (let i = 0; i < count; i++) {
    const at = metricsAt + i * glyphRecordSize;
    const metrics = Buffer.from(source.subarray(at, at + glyphRecordSize));
    const [x, y, right, bottom] = [0, 2, 4, 6].map((offset) => metrics.readUInt16LE(offset));
    if (x > right || y > bottom || right - x > width || bottom - y > height) {
      throw new Error(`Invalid glyph ${i} bounds`);
    }
    const size = (right - x) * channels;
    const cell = Buffer.alloc(size * (bottom - y));
    const copied = Math.max(0, Math.min(right, width) - x) * channels;
    for (let row = y; row < Math.min(bottom, height) && copied; row++) {
      const start = (row * width + x) * channels;
      pixels.copy(cell, (row - y) * size, start, start + copied);
    }
    cells.push({ width: right - x, height: bottom - y, metrics, pixels: cell });
  }
  for (const [i, slot] of hebrewSlots.entries()) {
    const codepoint = 0x05d0 + i;
    const template = cells[source.readUInt16LE(mappingsAt + (65 + i) * 2)];
    const metrics = Buffer.from(template.metrics);
    const { width: glyphWidth, pixels: rasterized } = raster(codepoint, template.height, channels);
    metrics.writeInt16LE(0, 8);
    metrics.writeInt16LE(glyphWidth, 10);
    metrics.writeUInt16LE(Math.max(1, glyphWidth - 1), 12);
    const alias = win1252.decode(Uint8Array.of(slot)).codePointAt(0)!;
    for (const character of new Set([codepoint, slot, alias])) {
      extended.writeUInt16LE(cells.length, mappingsAt + character * 2);
    }
    cells.push({ width: glyphWidth, height: template.height, metrics, pixels: rasterized });
  }
  extended.writeUInt32LE(cells.length, 4);
  let x = 1;
  let y = 1;
  let rowHeight = 0;
  const positions = cells.map((cell) => {
    if (cell.width + 2 > width) throw new Error("Glyph is wider than the atlas");
    if (x + cell.width + 1 > width) {
      x = 1;
      y += rowHeight + 1;
      rowHeight = 0;
    }
    const position = { x, y };
    x += cell.width + 1;
    rowHeight = Math.max(rowHeight, cell.height);
    return position;
  });
  const packedHeight = 2 ** Math.ceil(Math.log2(y + rowHeight + 1));
  const atlas = Buffer.alloc(width * packedHeight * channels);
  if (channels === 2) for (let i = 0; i < atlas.length; i += 2) atlas[i] = 255;
  for (const [i, cell] of cells.entries()) {
    const position = positions[i];
    const rowBytes = cell.width * channels;
    for (let row = 0; row < cell.height; row++) {
      cell.pixels.copy(
        atlas,
        ((position.y + row) * width + position.x) * channels,
        row * rowBytes,
        (row + 1) * rowBytes
      );
    }
    for (const [field, value] of [
      position.x,
      position.y,
      position.x + cell.width,
      position.y + cell.height,
    ].entries()) {
      cell.metrics.writeUInt16LE(value, field * 2);
    }
    cell.metrics.copy(extended, metricsAt + i * glyphRecordSize);
  }
  const compressed = gzipSync(atlas, { level: 9 });
  const header = Buffer.alloc(textureHeader);
  header.write(magic);
  header.writeUInt16LE(width, 4);
  header.writeUInt16LE(packedHeight, 6);
  header.writeUInt32LE(atlas.length, 8);
  header.writeUInt32LE(compressed.length, 12);
  return { font: extended, texture: Buffer.concat([header, compressed]) };
}

function main() {
  const [archive, output] = process.argv.slice(2);
  if (!output) throw new Error("Usage: bun build-fonts.ts FULL.DATA OUTPUT");
  mkdirSync(output);
  mkdirSync(join(output, "fonts"));
  withArchive(archive, (fd, index) => {
    const names = [...index.keys()].filter((name) => /^fonts\/[^/]+\.font$/.test(name)).sort();
    if (!names.length) throw new Error("No native fonts in the archive");
    for (const name of names) {
      const textureName = name.replace(/\.font$/, ".ftx");
      const texture = index.get(textureName);
      if (!texture) throw new Error(`Missing ${textureName}`);
      const built = buildFont(readEntry(fd, index.get(name)!), readEntry(fd, texture));
      writeFileSync(join(output, name), built.font);
      writeFileSync(join(output, textureName), built.texture);
    }
    console.log(`Built ${names.length} font and atlas pairs`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
