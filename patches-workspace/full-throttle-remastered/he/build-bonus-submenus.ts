import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PNG } from "pngjs";
import {
  centeredText,
  clear,
  drawVisual,
  inPolygon,
  maskRegion,
  measureVisual,
  overlay,
  type Point,
  paint,
  pixel,
  type Rect,
} from "./artwork.ts";
import { visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

function label(
  image: RgbaImage,
  box: Rect,
  text: string,
  points: number,
  fill: string,
  angle = 0,
  stroke?: string
) {
  centeredText(image, box, [visualOrder(text)], { points, fill, angle, stroke });
}

function replaceDarkLetters(image: RgbaImage, box: Rect, text: string, points: number, angle = 0) {
  const [left, top] = box;
  const { width, height, mask } = maskRegion(
    image,
    box,
    ([r, g, b, a]) => a > 160 && Math.max(r, g, b) < 65,
    1
  );
  for (let y = 0; y < height; y++) {
    const sample = pixel(image, left - 4, top + y);
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]) paint(image, left + x, top + y, sample);
    }
  }
  label(image, box, text, points, "#181315", angle);
}

function concept(image: RgbaImage) {
  replaceDarkLetters(image, [91, 83, 310, 156], "אמנות", 59, 8);
  replaceDarkLetters(image, [151, 166, 286, 323], "קונספט", 46, 8);

  const back: Rect = [114, 926, 270, 977];
  const { width, height, mask } = maskRegion(
    image,
    back,
    ([r, g, b]) => Math.min(r, g, b) > 178,
    2
  );
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x])
        paint(image, back[0] + x, back[1] + y, pixel(image, back[2], back[1] + y));
    }
  }
  label(image, back, "חזרה", 52, "#fff9f1");
  const highlight: Rect = [131, 1090, 293, 1150];
  clear(image, highlight);
  label(image, highlight, "חזרה", 52, "#dc770d", 0, "#ffe3a0");
}

function recordTitle(image: RgbaImage, [left, top]: Point, background: boolean) {
  const polygon: Point[] = [
    [0, 98],
    [99, 80],
    [209, 44],
    [341, 0],
    [355, 58],
    [229, 116],
    [0, 145],
  ];
  for (let y = 0; y < 145; y++) {
    for (let x = 0; x < 355; x++) {
      if (!inPolygon(polygon, x, y)) continue;
      const [r, g, b, a] = pixel(image, left + x, top + y);
      if (a < 20 || Math.min(r, g, b) < 46) continue;
      paint(image, left + x, top + y, background ? [32, 28, 27, 255] : [0, 0, 0, 0]);
    }
  }
  const text = visualOrder("תיבת נגינה");
  const points = 62;
  const metrics = measureVisual(text, points);
  overlay(image, [left - 4, top - 6, left + 359, top + 151], (ctx, width, height) => {
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-15 * Math.PI) / 180);
    ctx.fillStyle = "#2a2425";
    ctx.fillRect(-168, -30, 336, 60);
    drawVisual(
      ctx,
      text,
      -metrics.width / 2,
      (metrics.ascent - metrics.descent) / 2,
      points,
      "#d5c8c9"
    );
  });
}

function jukebox(image: RgbaImage, hasHighlights: boolean) {
  replaceDarkLetters(image, [178, 892, 330, 946], "חזרה", 48);
  replaceDarkLetters(image, [729, 892, 888, 951], "מוזיקה", 44);
  replaceDarkLetters(image, [941, 892, 1395, 952], "הערות המפתחים", 50);
  recordTitle(image, [1510, 890], true);
  if (!hasHighlights) return;

  replaceDarkLetters(image, [1072, 1391, 1220, 1443], "חזרה", 48);
  replaceDarkLetters(image, [1292, 1120, 1455, 1180], "מוזיקה", 44);
  replaceDarkLetters(image, [1312, 1382, 1474, 1445], "מוזיקה", 44);
  replaceDarkLetters(image, [246, 1647, 707, 1710], "הערות המפתחים", 50);
  replaceDarkLetters(image, [12, 1839, 475, 1908], "הערות המפתחים", 50);
  for (const at of [
    [82, 1200],
    [540, 1200],
    [82, 1464],
  ] as const)
    recordTitle(image, at, false);
}

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Usage: bun build-bonus-submenus.ts ATLAS_EXPORT OUTPUT");

function override(path: string, draw: (image: RgbaImage) => void) {
  const image = PNG.sync.read(readFileSync(join(input, path)));
  draw(image);
  const destination = join(output, path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, PNG.sync.write(image));
}

override("ui/conceptartmenu/en/en_conceptartmenu_bundle_pk_a00.png", concept);
override("ui/jukeboxmenu/en/en_jukebox_bundle_pk_a00.png", (image) => jukebox(image, true));
override("ui/jukeboxmenu/en/en_jukebox_bundle_pk_a01.png", (image) => jukebox(image, false));
