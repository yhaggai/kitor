import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createCanvas, Path2D, type SKRSContext2D } from "@napi-rs/canvas";
import { parse } from "csv-parse/sync";
import { openSync } from "fontkit";
import type { RgbaImage } from "./ui-atlas.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../day-of-the-tentacle-remastered/he/patch.json", import.meta.url));

export type Rect = readonly [left: number, top: number, right: number, bottom: number];
export type Pixel = readonly [red: number, green: number, blue: number, alpha: number];
export type Point = readonly [number, number];

const face = openSync(
  fileURLToPath(
    new URL(
      "../../day-of-the-tentacle-remastered/he/prototype/fonts/NotoSansHebrew.ttf",
      import.meta.url
    )
  )
).getVariation({ wght: 700 });

export function uiStrings(): Map<number, string> {
  const rows = parse(readFileSync(new URL("./ui.he.csv", import.meta.url)), {
    bom: true,
    columns: true,
    record_delimiter: ["\r\n", "\n", "\r"],
  }) as { index: string; replacement: string }[];
  return new Map(rows.map((row) => [Number(row.index), row.replacement]));
}

export function pixel(image: RgbaImage, x: number, y: number): Pixel {
  const at = (y * image.width + x) * 4;
  const data = image.data;
  return [data[at], data[at + 1], data[at + 2], data[at + 3]];
}

export function paint(image: RgbaImage, x: number, y: number, color: Pixel): void {
  image.data.set(color, (y * image.width + x) * 4);
}

export function contains([left, top, right, bottom]: Rect, x: number, y: number): boolean {
  return left <= x && x < right && top <= y && y < bottom;
}

export function inPolygon(polygon: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (const [i, [ax, ay]] of polygon.entries()) {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function clear(image: RgbaImage, [left, top, right, bottom]: Rect): void {
  for (let y = top; y < bottom; y++)
    image.data.fill(0, (y * image.width + left) * 4, (y * image.width + right) * 4);
}

export function maskRegion(
  image: RgbaImage,
  box: Rect,
  selected: (color: Pixel, x: number, y: number) => boolean,
  radius: number
) {
  const [left, top, right, bottom] = box;
  const width = right - left;
  const height = bottom - top;
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!selected(pixel(image, x + left, y + top), x + left, y + top)) continue;
      for (let row = Math.max(0, y - radius); row <= Math.min(height - 1, y + radius); row++) {
        mask.fill(
          1,
          row * width + Math.max(0, x - radius),
          row * width + Math.min(width, x + radius + 1)
        );
      }
    }
  }
  return { width, height, mask };
}

function glyphs(text: string) {
  return Array.from(text, (char) => face.glyphForCodePoint(char.codePointAt(0)!));
}

export function measureVisual(text: string, points: number) {
  const scale = points / face.unitsPerEm;
  const run = glyphs(text);
  const ink = run.filter((glyph) => Number.isFinite(glyph.bbox.minY));
  return {
    width: run.reduce((sum, glyph) => sum + glyph.advanceWidth, 0) * scale,
    ascent: ink.length ? Math.max(0, ...ink.map((glyph) => glyph.bbox.maxY)) * scale : 0,
    descent: ink.length ? Math.max(0, ...ink.map((glyph) => -glyph.bbox.minY)) * scale : 0,
  };
}

export function drawVisual(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  baseline: number,
  points: number,
  fill: string,
  stroke?: string
): void {
  const scale = points / face.unitsPerEm;
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(scale, -scale);
  ctx.fillStyle = fill;
  for (const glyph of glyphs(text)) {
    const path = new Path2D(glyph.path.toSVG());
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4 / scale;
      ctx.lineJoin = "round";
      ctx.stroke(path);
    }
    ctx.fill(path);
    ctx.translate(glyph.advanceWidth, 0);
  }
  ctx.restore();
}

export function overlay(
  image: RgbaImage,
  box: Rect,
  draw: (ctx: SKRSContext2D, width: number, height: number) => void
) {
  const [left, top, right, bottom] = box;
  const width = right - left;
  const height = bottom - top;
  const context = createCanvas(width, height).getContext("2d");
  draw(context, width, height);
  const layer = context.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = ((y + top) * image.width + x + left) * 4;
      const opacity = layer[from + 3] / 255;
      if (!opacity) continue;
      const old = (image.data[to + 3] / 255) * (1 - opacity);
      const total = opacity + old;
      for (let channel = 0; channel < 3; channel++) {
        image.data[to + channel] = Math.round(
          (layer[from + channel] * opacity + image.data[to + channel] * old) / total
        );
      }
      image.data[to + 3] = Math.round(total * 255);
    }
  }
}

export function centeredText(
  image: RgbaImage,
  box: Rect,
  visualLines: string[],
  options: {
    points: number;
    fill: string;
    angle?: number;
    stroke?: string;
    glow?: string;
    offset?: Point;
  }
) {
  const { points, fill, angle = 0, glow, stroke, offset = [0, 0] } = options;
  const advance = points * 1.05;
  const metrics = visualLines.map((line) => measureVisual(line, points));
  const firstBaseline =
    (metrics[0].ascent - metrics.at(-1)!.descent - advance * (metrics.length - 1)) / 2;
  overlay(image, box, (ctx, width, height) => {
    ctx.translate(width / 2 + offset[0], height / 2 + offset[1]);
    ctx.rotate((-angle * Math.PI) / 180);
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
    }
    visualLines.forEach((line, i) => {
      drawVisual(
        ctx,
        line,
        -metrics[i].width / 2,
        firstBaseline + advance * i,
        points,
        fill,
        stroke
      );
    });
  });
}
