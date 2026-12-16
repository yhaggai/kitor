import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import {
  centeredText,
  contains,
  drawVisual,
  maskRegion,
  measureVisual,
  overlay,
  type Pixel,
  paint,
  pixel,
  type Rect,
  uiStrings,
} from "./artwork.ts";
import { unpoint, visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

const directory = "ui/howtoplaymenu/en";
const pages: readonly [number, number, Rect, Rect][] = [
  [508, 509, [855, 72, 1730, 226], [850, 266, 1738, 930]],
  [512, 513, [850, 72, 1775, 226], [850, 242, 1740, 945]],
  [516, 517, [120, 65, 1135, 215], [110, 300, 1125, 860]],
  [504, 505, [850, 65, 1760, 225], [850, 295, 1730, 780]],
  [492, 493, [130, 65, 1080, 215], [110, 350, 1060, 750]],
  [496, 497, [120, 65, 1110, 245], [135, 302, 1080, 870]],
  [500, 501, [850, 60, 1750, 220], [850, 275, 1738, 875]],
];
const callouts = new Map<number, readonly [Rect, string][]>([
  [
    2,
    [
      [[1428, 546, 1690, 585], "תקיפה"],
      [[1428, 619, 1730, 661], "החלפת נשק"],
      [[1245, 864, 1395, 908], "תקיפה"],
      [[1447, 864, 1735, 908], "החלפת נשק"],
    ],
  ],
  [
    6,
    [
      [[362, 194, 790, 246], "הסתכלות – עיניים"],
      [[362, 414, 790, 465], "דיבור או שימוש – פה"],
      [[362, 626, 806, 679], "הרמה או אגרוף – יד"],
      [[362, 847, 790, 900], "בעיטה – מגף"],
    ],
  ],
]);

function blue([r, g, b, a]: Pixel): boolean {
  return a > 230 && r > 80 && r < 185 && b > r + 4 && g > r - 5;
}

function erase(image: RgbaImage, box: Rect, donors: RgbaImage[], white = false, protect?: Rect) {
  const [left, top] = box;
  const { width, height, mask } = maskRegion(
    image,
    box,
    ([r, g, b, a]) => a > 180 && (white ? Math.min(r, g, b) > 174 : r < 105 && g < 105 && b < 115),
    2
  );
  if (!mask.includes(1)) throw new Error(`No original lettering found in ${box}`);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const xx = x + left;
      const yy = y + top;
      if (!mask[y * width + x] || (protect && contains(protect, xx, yy))) continue;
      const samples = donors.map((donor) => pixel(donor, xx, yy)).filter(blue);
      samples.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
      let restored = samples[Math.floor(samples.length / 2)];
      if (!restored) {
        for (const delta of [12, -12, 122, -122, 240, -240]) {
          if (xx + delta < 0 || xx + delta >= image.width) continue;
          const alternative = pixel(image, xx + delta, yy);
          if (blue(alternative)) {
            restored = alternative;
            break;
          }
        }
      }
      paint(image, xx, yy, restored ?? [125, 128, 157, 255]);
    }
  }
}

function fit(image: RgbaImage, logical: string, box: Rect, size: number, color = "#38201b") {
  const width = box[2] - box[0];
  const height = box[3] - box[1];
  for (let points = size; points >= 22; points--) {
    const lines: string[] = [];
    let current = "";
    for (const word of logical.trim().split(/\s+/u)) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && measureVisual(visualOrder(candidate), points).width > width - 24) {
        lines.push(current);
        current = word;
      } else current = candidate;
    }
    lines.push(current);
    const visual = lines.map(visualOrder);
    const metrics = visual.map((line) => measureVisual(line, points));
    const ascent = Math.max(...metrics.map((line) => line.ascent));
    const descent = Math.max(...metrics.map((line) => line.descent));
    const advance = Math.round(points * 1.11);
    if (
      (lines.length - 1) * advance + ascent + descent > height - 12 ||
      metrics.some((line) => line.width > width - 24)
    )
      continue;
    overlay(image, box, (ctx) => {
      for (const [i, line] of visual.entries()) {
        drawVisual(
          ctx,
          line,
          width - 14 - metrics[i].width,
          9 + ascent + i * advance,
          points,
          color
        );
      }
    });
    return;
  }
  throw new Error(`Cannot fit translated Help text into ${box}`);
}

const [source, output] = process.argv.slice(2);
if (!output) throw new Error("Usage: bun build-help-pages.ts ATLAS_EXPORT OUTPUT");
const strings = uiStrings();
const label = (id: number) => unpoint(strings.get(id)!);
const names = pages.map((_, i) => `en_howtoplaymenu_bundle_pk_a0${i}.png`);
const originals = names.map((name) => PNG.sync.read(readFileSync(join(source, directory, name))));
const destination = join(output, directory);
mkdirSync(destination, { recursive: true });
for (const [i, [title, body, titleBox, bodyBox]] of pages.entries()) {
  const original = originals[i];
  const image = { ...original, data: Buffer.from(original.data) };
  const donors = originals.filter((_, page) => page !== i);
  erase(image, titleBox, donors);
  fit(image, label(title), titleBox, 76);
  erase(image, bodyBox, donors, false, i === 6 ? [1205, 686, 1380, 925] : undefined);
  fit(image, label(body), bodyBox, 64);
  for (const [box, text] of callouts.get(i) ?? []) {
    erase(image, box, donors);
    fit(image, text, box, 36);
  }
  const back = [111, 912, 284, 970] as const;
  erase(image, back, donors, true);
  // The game overlays the orange sprite on this label instead of replacing it.
  centeredText(image, [110, 918, 268, 974], [visualOrder(label(373))], {
    points: 45,
    fill: "#ffffff",
  });
  for (let y = 957; y < 1029; y++) {
    const backdrop = pixel(image, 646, y);
    for (let x = 654; x < 1260; x++) {
      const [r, g, b] = pixel(image, x, y);
      if (r > 60 && r > g + 18 && r > b + 25) paint(image, x, y, backdrop);
    }
  }
  fit(image, label(382), [755, 957, 1129, 1029], 58, "#ea691e");
  if (i === 0) {
    const hover = [132, 1081, 291, 1141] as const;
    for (let y = hover[1]; y < hover[3]; y++) {
      for (let x = hover[0]; x < hover[2]; x++) paint(image, x, y, [0, 0, 0, 0]);
    }
    const visual = visualOrder(label(373));
    const { width, ascent, descent } = measureVisual(visual, 45);
    overlay(image, hover, (ctx, w, h) =>
      drawVisual(ctx, visual, (w - width) / 2, (h + ascent - descent) / 2, 45, "#da6c13", "#ffcd86")
    );
  }
  writeFileSync(join(destination, names[i]), PNG.sync.write(image));
  console.log(`${names[i]}: catalog rows ${title}, ${body}`);
}
