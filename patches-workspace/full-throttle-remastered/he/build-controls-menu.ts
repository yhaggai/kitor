import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import {
  centeredText,
  clear,
  maskRegion,
  type Pixel,
  paint,
  pixel,
  type Rect,
  uiStrings,
} from "./artwork.ts";
import { unpoint, visualOrder } from "./render-hebrew.ts";

const path = "ui/controlsmenu/en/en_controlsmenu_bundle_pk_a00.png";
const strings = uiStrings();
type Text = string | number;
const labels: [Rect, Text[], number][] = [
  [[216, 29, 316, 59], [377], 70],
  [[112, 78, 211, 90], [452], 30],
  [[112, 121, 215, 133], [481], 30],
  [[112, 166, 225, 179], ["הערות המפתחים"], 30],
  [[112, 207, 245, 221], [453], 30],
  [[326, 79, 472, 93], [451], 30],
  [[326, 115, 478, 138], [455, "דילוג על קרב אופנועים"], 28],
  [[361, 148, 476, 187], [467, "(באופנוע)", 468, "(במכונית)"], 28],
  [[360, 194, 476, 236], [478, 472, 475, 477], 28],
  [[360, 240, 496, 274], [459, 474, 471], 27],
  [[47, 242, 99, 262], [373], 45],
  [[216, 332, 316, 363], [377], 70],
  [[203, 365, 329, 380], [453], 29],
  [[68, 379, 152, 393], [465], 28],
  [[366, 379, 458, 393], [465], 28],
  [[246, 389, 307, 404], [452], 27],
  [[68, 420, 153, 436], [451], 29],
  [[68, 445, 143, 461], ["הערות המפתחים"], 27],
  [[45, 472, 152, 508], [457, "היגוי האופנוע", "היגוי המכונית"], 27],
  [[377, 415, 473, 431], [459], 29],
  [[395, 430, 491, 444], ["ביטול / דילוג"], 27],
  [[394, 448, 506, 520], [478, 472, 475, 481, 477, 480], 27],
  [[279, 525, 475, 561], [474, 471, 479], 29],
  [[216, 566, 310, 584], [458], 26],
  [[47, 544, 99, 563], [373], 45],
];

function atlasBox(box: Rect): Rect {
  const scale = 2048 / 610;
  const [x, y, right, bottom] = box;
  return [
    Math.floor(x * scale),
    Math.floor(y * scale),
    Math.ceil(right * scale),
    Math.ceil(bottom * scale),
  ];
}

function restoreWhiteLettering(image: ReturnType<typeof PNG.sync.read>, box: Rect, shadow = false) {
  const [left, top] = box;
  const source = { ...image, data: Buffer.from(image.data) };
  const { width, height, mask } = maskRegion(
    source,
    box,
    ([r, g, b, a]) =>
      a > 180 && ((Math.min(r, g, b) > 125 && r - b < 36) || (shadow && Math.max(r, g, b) < 39)),
    2
  );
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      const xx = x + left;
      const yy = y + top;
      const colors: Pixel[] = [];
      for (const step of [5, 9, 17, 25, 36]) {
        for (const [dx, dy] of [
          [step, 0],
          [-step, 0],
          [0, step],
          [0, -step],
        ]) {
          const rgba = pixel(source, xx + dx, yy + dy);
          const light = Math.max(rgba[0], rgba[1], rgba[2]);
          if (rgba[3] > 220 && light < 124 && (!shadow || light >= 39)) colors.push(rgba);
        }
        if (colors.length >= 4) break;
      }
      if (!colors.length) continue;
      colors.sort((a, b) => a[0] - b[0]);
      paint(image, xx, yy, colors[Math.floor(colors.length / 2)]);
    }
  }
}

const [source, output] = process.argv.slice(2);
if (!output) throw new Error("Usage: bun build-controls-menu.ts ATLAS_EXPORT OUTPUT");
const image = PNG.sync.read(readFileSync(join(source, path)));
const label = (text: Text) =>
  visualOrder(unpoint(typeof text === "number" ? strings.get(text)! : text));
for (const [region, lines, points] of labels) {
  const settled = atlasBox(region);
  restoreWhiteLettering(image, settled, lines[0] === 377);
  centeredText(image, settled, lines.map(label), { points, fill: "#ffffff" });
}
const hover = atlasBox([536, 346, 584, 364]);
clear(image, hover);
centeredText(image, hover, [label(373)], { points: 45, fill: "#da6c13", stroke: "#ffcd86" });
const destination = join(output, "ui/controlsmenu/en");
mkdirSync(destination, { recursive: true });
writeFileSync(join(output, path), PNG.sync.write(image));
