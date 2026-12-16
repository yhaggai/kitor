import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { readCatalog } from "./catalogRows";
import { digits, openFont, shape, stage } from "./fonts";

// DockingBoardObjects0 in sharedassets35.assets is a 2048² BC3 atlas.
// The fixed text and six draggable signs are transparent, white-ink sprites.
// Unity sprite rectangles use bottom-left coordinates. Label boxes within
// each rectangle are measured from its top-left corner.
type Label = [id: number, x: number, y: number, width: number, height: number];
type Sprite = [x: number, y: number, width: number, height: number, labels: Label[]];
const signs: Sprite[] = [
  [
    946,
    231,
    917,
    727,
    [
      [6843, 0, 9, 438, 50],
      [6852, 500, 0, 417, 46],
      [6846, 12, 330, 404, 51],
      [6855, 542, 324, 318, 50],
      [6847, 22, 449, 421, 52],
      [6856, 532, 443, 344, 51],
      [6849, 142, 679, 209, 48],
      [6858, 520, 671, 371, 51],
    ],
  ],
  [508, 89, 341, 40, [[6848, 0, 0, 341, 40]]],
  [508, 178, 364, 51, [[6845, 0, 0, 364, 51]]],
  [789, 16, 394, 41, [[6854, 0, 0, 394, 41]]],
  [1311, 62, 419, 41, [[6844, 0, 0, 419, 41]]],
  [2, 57, 451, 49, [[6853, 0, 0, 451, 49]]],
  [1734, 64, 305, 39, [[6857, 0, 0, 305, 39]]],
];

export function localizeBoard(data: Buffer): Buffer {
  assert.equal(data.length, 2048 * 2048);
  const result = Buffer.from(data);
  const rows = new Map(readCatalog().map((r) => [Number(r.key), r.hebrew]));
  const font = openFont(readFileSync(join(stage, "10499.ttf")));
  const table: Record<string, string> = JSON.parse(
    readFileSync(join(stage, "clusters.json"), "utf8")
  );
  for (const [sx, sy, w, h, labels] of signs) {
    const ctx = createCanvas(w, h).getContext("2d");
    for (const [id, x, y, width, height] of labels) {
      const text = rows.get(id);
      assert(
        text && /^[א-ת\u05b0-\u05c7״׳ ]+$/.test(text),
        "Expected a single Hebrew board label: " + id
      );
      const encoded = text.replace(digits, (s) => table[s]);
      const visual = [...encoded]
        .map((s) => table[s] ?? s)
        .reverse()
        .join("");
      const run = shape(font, visual);
      let left = Infinity,
        right = -Infinity,
        top = -Infinity,
        bottom = Infinity,
        advance = 0;
      for (const g of run) {
        const ext = font.glyphExtents(g.id);
        if (ext?.width) {
          left = Math.min(left, advance + g.xOffset + ext.xBearing);
          right = Math.max(right, advance + g.xOffset + ext.xBearing + ext.width);
          top = Math.max(top, g.yOffset + ext.yBearing);
          bottom = Math.min(bottom, g.yOffset + ext.yBearing + ext.height);
        }
        advance += g.xAdvance;
      }
      // Keep all ink inside complete 4x4 blocks so adjacent sprite pixels
      // never need recoloring, even when the rect begins inside a block.
      const scale = Math.min(
        46 / font.face.upem,
        (width - 10) / (right - left),
        (height - 10) / (top - bottom)
      );
      assert(scale * font.face.upem >= 24, "Board label too small: " + id);
      ctx.save();
      ctx.translate(x + width / 2, y + height / 2);
      ctx.scale(scale, -scale);
      ctx.translate(-(left + right) / 2, -(top + bottom) / 2);
      for (const g of run) {
        ctx.save();
        ctx.translate(g.xOffset, g.yOffset);
        ctx.fill(new Path2D(font.glyphToPath(g.id)));
        ctx.restore();
        ctx.translate(g.xAdvance, g.yAdvance);
      }
      ctx.restore();
    }
    const pixels = ctx.getImageData(0, 0, w, h).data;
    writeSprite(data, result, sx, sy, w, h, pixels);
  }
  return result;
}

// One 2048² BC3 atlas. Callers provide RGBA pixels in top-down order and
// RGB565 endpoints for the ink and optional outline.
export function writeSprite(
  data: Buffer,
  result: Buffer,
  sx: number,
  sy: number,
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  opacity = 179,
  inkColor = 0xffff,
  outlineColor = inkColor
) {
  assert.equal(data.length, 2048 * 2048);
  assert.equal(result.length, data.length);
  assert.equal(pixels.length, w * h * 4);
  assert(sx >= 0 && sy >= 0 && sx + w <= 2048 && sy + h <= 2048);
  const rgb = (v: number) => [
    ((v >> 11) * 255) / 31,
    (((v >> 5) & 63) * 255) / 63,
    ((v & 31) * 255) / 31,
  ];
  const fg = rgb(inkColor),
    bg = rgb(outlineColor);
  const palette = [
    fg,
    bg,
    fg.map((v, i) => (2 * v + bg[i]) / 3),
    bg.map((v, i) => (2 * v + fg[i]) / 3),
  ];
  for (let y = sy & ~3; y < sy + h; y += 4)
    for (let x = sx & ~3; x < sx + w; x += 4) {
      const offset = ((y / 4) * 512 + x / 4) * 16;
      const shared = x < sx || x + 4 > sx + w || y < sy || y + 4 > sy + h;
      // BC3 stores sixteen 3-bit alpha selectors after the two endpoints.
      // In a shared block keep the original palette and all outside selectors.
      // Overlapping transparent padding can share a block with an earlier sprite.
      const a = result[offset],
        b = result[offset + 1];
      const transparent = a === 0 ? 0 : b === 0 ? 1 : a <= b ? 6 : -1;
      let colors = 0,
        bits = 0,
        ink = false,
        hadInk = false;
      const old = result.readUIntLE(offset + 2, 6);
      for (let i = 0; i < 16; i++) {
        const dx = x + (i % 4) - sx,
          dy = h - 1 - (y + (i >> 2) - sy);
        const factor = 2 ** (3 * i);
        const original = Math.floor(old / factor) & 7;
        let code = original;
        hadInk ||= original !== transparent;
        if (dx >= 0 && dx < w && dy >= 0 && dy < h) {
          const at = 4 * (dy * w + dx);
          const alpha = pixels[at + 3];
          if (shared) {
            assert(!alpha && transparent >= 0, "Unexpected sign edge");
            code = transparent;
          } else {
            const level = Math.round((alpha * 7) / 255);
            ink ||= level > 0;
            if (level && inkColor !== outlineColor) {
              let closest = 0;
              let best = Infinity;
              for (const [index, [r, g, b]] of palette.entries()) {
                const distance =
                  (r - pixels[at]) ** 2 + (g - pixels[at + 1]) ** 2 + (b - pixels[at + 2]) ** 2;
                if (distance < best) {
                  best = distance;
                  closest = index;
                }
              }
              colors += closest * 4 ** i;
            }
            code = level === 7 ? 0 : level === 0 ? 1 : 8 - level;
          }
        }
        bits += code * factor;
      }
      if (!shared && !ink && !hadInk) continue;
      if (!shared) {
        result[offset] = opacity;
        result[offset + 1] = 0;
        if (ink) {
          result.writeUInt16LE(inkColor, offset + 8);
          result.writeUInt16LE(inkColor === outlineColor ? 0 : outlineColor, offset + 10);
          result.writeUInt32LE(colors, offset + 12);
        }
      }
      result.writeUIntLE(bits, offset + 2, 6);
    }
}
