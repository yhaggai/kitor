import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import {
  centeredText,
  clear,
  inPolygon,
  maskRegion,
  type Pixel,
  type Point,
  paint,
  pixel,
  type Rect,
} from "./artwork.ts";
import { visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

const directory = "ui/optionsmenu";
const highlights: [Rect, string, number, number][] = [
  [[15, 1105, 265, 1490], "מקשים", -53, 82],
  [[300, 1130, 660, 1450], "הגדרות", -41, 83],
  [[700, 1100, 1035, 1287], "קרדיטים", -18, 71],
  [[26, 1530, 265, 1778], "איך\nמשחקים", 6, 60],
  [[391, 1539, 626, 1638], "חזרה", 4, 65],
];
const background: [Point[], string, number, number][] = [
  [
    [
      [394, 65],
      [456, 56],
      [645, 386],
      [623, 429],
      [580, 407],
    ],
    "מקשים",
    -55,
    85,
  ],
  [
    [
      [127, 247],
      [179, 248],
      [462, 447],
      [448, 523],
      [403, 517],
      [126, 312],
    ],
    "הגדרות",
    -38,
    81,
  ],
  [
    [
      [55, 580],
      [103, 582],
      [371, 682],
      [370, 735],
      [320, 734],
      [65, 636],
    ],
    "קרדיטים",
    -18,
    70,
  ],
  [
    [
      [795, 249],
      [977, 224],
      [1014, 420],
      [827, 465],
    ],
    "איך\nמשחקים",
    7,
    66,
  ],
  [
    [
      [1148, 655],
      [1650, 550],
      [1731, 549],
      [1735, 691],
      [1204, 828],
    ],
    "עזרה",
    17,
    144,
  ],
  [
    [
      [1073, 882],
      [1822, 700],
      [1856, 829],
      [1125, 1007],
      [1081, 984],
    ],
    "ואפשרויות",
    16,
    130,
  ],
  [
    [
      [1599, 963],
      [1821, 946],
      [1823, 1021],
      [1603, 1041],
    ],
    "חזרה",
    4,
    66,
  ],
];

function eraseTableText(image: RgbaImage, polygon: Point[]): Rect {
  const xs = polygon.map(([x]) => x);
  const ys = polygon.map(([, y]) => y);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1] as const;
  const [left, top] = box;
  const original = { ...image, data: Buffer.from(image.data) };
  const { width, height, mask } = maskRegion(
    original,
    box,
    ([r, g, b], x, y) => r < 106 && g < 79 && b < 57 && r >= g - 4 && inPolygon(polygon, x, y),
    3
  );
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      const xx = x + left;
      const yy = y + top;
      const samples: Pixel[] = [];
      for (const step of [7, 12, 19, 29, 44]) {
        for (const [dx, dy] of [
          [0, -step],
          [0, step],
          [-step, 0],
          [step, 0],
        ]) {
          const color = pixel(original, xx + dx, yy + dy);
          const [r, g, b, a] = color;
          if (a > 230 && r + 2 < g && g < 110 && r > b + 12) samples.push(color);
        }
        if (samples.length >= 3) break;
      }
      if (!samples.length) continue;
      const average = (channel: number) =>
        Math.round(samples.reduce((sum, color) => sum + color[channel], 0) / samples.length);
      paint(image, xx, yy, [average(0), average(1), average(2), average(3)]);
    }
  }
  return box;
}

const [source, output] = process.argv.slice(2);
if (!output) throw new Error("Usage: bun build-options-menu.ts ATLAS_EXPORT OUTPUT");
const destination = join(output, directory);
mkdirSync(destination, { recursive: true });
for (let i = 0; i < 2; i++) {
  const name = `en_optionsmenu_bundle_pk_a0${i}.png`;
  const image = PNG.sync.read(readFileSync(join(source, directory, name)));
  if (i === 0) {
    for (const [box, label, angle, points] of highlights) {
      clear(image, box);
      centeredText(image, box, label.split("\n").map(visualOrder), {
        angle,
        points,
        fill: "#f02721",
        stroke: "#ffa86c",
      });
    }
  } else {
    for (const [polygon, label, angle, points] of background) {
      const box = eraseTableText(image, polygon);
      centeredText(image, box, label.split("\n").map(visualOrder), {
        angle,
        points,
        fill: "#25170c",
      });
    }
  }
  writeFileSync(join(destination, name), PNG.sync.write(image));
}
