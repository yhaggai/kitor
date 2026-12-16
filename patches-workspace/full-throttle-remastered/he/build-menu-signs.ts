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
  uiStrings,
} from "./artwork.ts";
import { unpoint, visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

const directory = "ui/mainmenu/en";
const exitSigns = {
  main: [
    [[1204, 1092, 1369, 1168], false],
    [[106, 1743, 278, 1827], true],
  ],
  pause: [
    [[1203, 1089, 1371, 1169], true],
    [[107, 1747, 278, 1827], false],
  ],
} as const;
const loadSigns = new Map<number, Rect>([
  [0, [1426, 117, 1589, 209]],
  [1, [33, 1607, 216, 1715]],
]);
const saveSigns = new Map<number, Rect>([
  [0, [1632, 373, 1778, 472]],
  [2, [1800, 823, 1974, 935]],
]);
const strings = uiStrings();
const visual = (text: string) => [visualOrder(unpoint(text))];
const label = (id: number) => strings.get(id)!;

function mix(a: Pixel, b: Pixel, fraction: number): Pixel {
  return [0, 1, 2, 3].map((i) => Math.round(a[i] + (b[i] - a[i]) * fraction)) as unknown as Pixel;
}

function erase(image: RgbaImage, box: Rect, selected: (color: Pixel) => boolean, radius: number) {
  const [left, top] = box;
  const { width, height, mask } = maskRegion(image, box, selected, radius);
  for (let y = 0; y < height; y++) {
    const original = Array.from({ length: width }, (_, x) => pixel(image, left + x, top + y));
    let x = 0;
    while (x < width) {
      if (!mask[y * width + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < width && mask[y * width + x]) x++;
      const a = original[Math.max(0, start - 1)];
      const b = original[Math.min(x, width - 1)];
      for (let c = start; c < x; c++)
        paint(image, left + c, top + y, mix(a, b, (c - start + 1) / (x - start + 1)));
    }
  }
}

function repaint(
  image: RgbaImage,
  box: Rect,
  text: string,
  points: number,
  fill: string,
  angle: number,
  pale = false
) {
  erase(image, box, ([r, g, b]) => (pale ? r > 151 && g > 112 : Math.max(r, g, b) < 55), 2);
  centeredText(image, box, visual(text), { points, fill, angle });
}

function paintExit(image: RgbaImage, box: Rect, lit: boolean) {
  const [left, top, right, bottom] = box;
  for (let y = top; y < bottom; y++) {
    const a = pixel(image, left - 8, y);
    const b = pixel(image, right + 8, y);
    for (let x = left; x < right; x++)
      paint(image, x, y, mix(a, b, (x - left) / (right - left - 1)));
  }
  centeredText(image, box, visual(label(401)), {
    points: 57,
    fill: lit ? "#ccffa2" : "#6b896c",
    glow: lit ? "#97f942" : undefined,
  });
}

function paintLoad(image: RgbaImage, box: Rect, lit: boolean) {
  const [left, top, right, bottom] = box;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++)
      paint(image, x, y, pixel(image, left - 3, y + Math.round((x - left + 3) * 0.1)));
  }
  const text = visual("טעינה");
  const points = lit ? 51 : 47;
  centeredText(image, box, text, { points, fill: "#261934", offset: [3, 8] });
  centeredText(image, box, text, { points, fill: lit ? "#ffe1d9" : "#dd9f96", offset: [0, 4] });
}

function preserveShape(image: RgbaImage, box: Rect, polygon: Point[], edit: () => void) {
  const [left, top, right, bottom] = box;
  const saved: [number, number, Pixel][] = [];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (inPolygon(polygon, x - left, y - top)) saved.push([x, y, pixel(image, x, y)]);
    }
  }
  edit();
  for (const [x, y, color] of saved) paint(image, x, y, color);
}

function paintBonusBadge(image: RgbaImage, hover: boolean) {
  const box: Rect = hover ? [1859, 1688, 2005, 1764] : [656, 518, 800, 592];
  const inner: Point[] = [
    [0, 7],
    [33, 0],
    [75, 8],
    [109, 25],
    [145, 51],
    [119, 74],
    [94, 55],
    [68, 42],
    [39, 37],
    [4, 39],
  ];
  const [left, top, right, bottom] = box;
  const satin: Pixel = hover ? [163, 148, 153, 255] : [208, 174, 165, 255];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (!inPolygon(inner, x - left, y - top)) continue;
      const [r, g, b, a] = pixel(image, x, y);
      const brightness = (r + g + b) / 3;
      if (a > 185 && (hover ? brightness > 181 : brightness < 156)) {
        paint(image, x, y, [satin[0], satin[1], satin[2], a]);
      }
    }
  }
  centeredText(image, box, visual("תוספות"), {
    points: 42,
    angle: -19,
    fill: hover ? "#f3e8ed" : "#3d2c27",
    offset: [0, -6],
  });
}

function highlights(image: RgbaImage, offset: number) {
  const at = ([left, top, right, bottom]: Rect): Rect => [
    left,
    top + offset,
    right,
    bottom + offset,
  ];
  preserveShape(
    image,
    at([59, 51, 148, 99]),
    [
      [0, 0],
      [42, 9],
      [59, 6],
      [77, 14],
      [86, 24],
      [69, 43],
      [56, 46],
      [41, 40],
      [8, 24],
    ],
    () => {
      clear(image, at([28, 4, 206, 154]));
      centeredText(image, at([32, 8, 204, 56]), visual("משחק"), {
        points: 40,
        fill: "#f7eef0",
        glow: "#ffe6e0",
      });
      centeredText(image, at([32, 103, 204, 150]), visual("חדש"), {
        points: 40,
        fill: "#f7eef0",
        glow: "#ffe6e0",
      });
    }
  );
  clear(image, at([448, 8, 720, 144]));
  clear(image, at([418, 34, 448, 96]));
  centeredText(image, at([448, 11, 718, 73]), visual("עזרה"), {
    points: 48,
    fill: "#f01d1b",
    glow: "#ffe6e0",
  });
  centeredText(image, at([448, 68, 718, 136]), visual("ואפשרויות"), {
    points: 48,
    fill: "#f01d1b",
    glow: "#ffe6e0",
  });
}

const [source, output] = process.argv.slice(2);
if (!output) throw new Error("Usage: bun build-menu-signs.ts ATLAS_EXPORT OUTPUT");
const destination = join(output, directory);
mkdirSync(destination, { recursive: true });
for (const [kind, signs] of Object.entries(exitSigns)) {
  for (let index = 0; index < 5; index++) {
    if (index === 2 && kind === "main") continue;
    const name = `en_${kind}menu_bundle_pk_a0${index}.png`;
    const image = PNG.sync.read(readFileSync(join(source, directory, name)));
    const loadBox = loadSigns.get(index);
    if (loadBox) paintLoad(image, loadBox, index === 1);
    const saveBox = saveSigns.get(index);
    if (kind === "pause" && saveBox) {
      erase(image, saveBox, ([r, g, b]) => r > 155 && g > 105 && Math.min(g, b) > r * 0.48, 3);
      const fill = index === 2 ? "#fff4f5" : "#deaab1";
      centeredText(image, saveBox, visual("שמירה"), { points: 46, fill });
    }
    if (index === 3) for (const [box, lit] of signs) paintExit(image, box, lit);
    if (kind === "main" && (index === 0 || index === 3)) paintBonusBadge(image, index === 3);
    if (index === 0) {
      preserveShape(
        image,
        [1158, 582, 1230, 624],
        [
          [0, 0],
          [37, 9],
          [47, 6],
          [65, 14],
          [71, 24],
          [57, 41],
          [43, 41],
          [32, 30],
          [6, 17],
        ],
        () => {
          repaint(image, [1149, 542, 1289, 604], "משחק", 41, "#d8b89b", -13, true);
          repaint(image, [1126, 602, 1279, 673], "חדש", 50, "#d8b89b", -13, true);
        }
      );
      repaint(image, [680, 941, 958, 1049], label(381), 35, "#191b0c", 12);
    }
    if (index === 4) {
      highlights(image, kind === "pause" ? 348 : 0);
      if (kind === "pause") {
        for (const x of [0, 472])
          repaint(image, [74 + x, 71, 224 + x, 111], label(400), 30, "#1d160e", 8);
      }
    }
    writeFileSync(join(destination, name), PNG.sync.write(image));
  }
}
