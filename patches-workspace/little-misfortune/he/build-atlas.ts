import fs from "node:fs";
import path from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import bidiFactory from "bidi-js";
import probe from "./rendering-probe.json" with { type: "json" };
import staticUI from "./static-ui.json" with { type: "json" };

const bidi = bidiFactory();

const destination = process.argv[2];
if (!destination) throw new Error("Pass the destination directory");
const font = path.resolve(import.meta.dirname, "../../disco-elysium/he/Assistant.ttf");
if (!GlobalFonts.registerFromPath(font, "Probe Hebrew")) throw new Error("Font unavailable");
type Line = { id: number; scene: string; english: string };
const segmenter = new Intl.Segmenter("he");
const points = new Map<string, number>();
for (const letter of "אבגדהוזחטיךכלםמןנסעףפץצקרשת־") points.set(letter, letter.codePointAt(0)!);

function displayLine(logical: string) {
  // Reorder the logical text before substituting precomposed atlas entries.
  const plain = logical.replace(/<\/?[bi]>/g, "");
  const embedding = bidi.getEmbeddingLevels(plain, "rtl");
  const positions = bidi.getReorderedIndices(plain, embedding);
  const mirrored = bidi.getMirroredCharactersMap(plain, embedding.levels);
  const clusters = Array.from(segmenter.segment(plain));
  const clusterAt: Intl.SegmentData[] = [];
  for (const item of clusters) {
    for (let i = item.index; i < item.index + item.segment.length; i++) clusterAt[i] = item;
  }
  const drawn = new Set();
  return positions
    .map((position) => {
      const item = clusterAt[position];
      if (drawn.has(item.index)) return "";
      drawn.add(item.index);
      const glyph = item.segment;
      if (/\p{Script=Hebrew}/u.test(glyph) || glyph === "⦁") {
        if (!points.has(glyph)) points.set(glyph, 0xe000 + points.size);
        return String.fromCodePoint(points.get(glyph)!);
      }
      return mirrored.get(position) ?? glyph;
    })
    .join("");
}

const menu = displayLine(probe.menu.hebrew);
const subtitle = displayLine(probe.subtitle.hebrew);
const menus = new Map([...Object.entries(probe.menuLabels), ...Object.entries(staticUI)]);
const source: Line[] = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], "utf8")) : [];
const byId = new Map(source.map((row) => [row.id, row]));
const entries = source.length
  ? fs
      .readFileSync(path.join(import.meta.dirname, "translation.he.tsv"), "utf8")
      .trimEnd()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [id, logical] = line.split("\t");
        const row = byId.get(Number(id));
        if (!row || !logical) throw new Error(`Invalid translation row ${id}`);
        // Control-only lines retain the engine's native token path.
        if (/^\[(?:local)?var:\d+\]$/.test(row.english) && logical === row.english) return null;
        if (row.scene === "MainMenu_New") menus.set(row.english.toUpperCase(), logical);
        const visual = logical
          .split("\\r")
          .map((paragraph) => {
            const lines = [""];
            // Count complete graphemes. Keep each subtitle row in reading order.
            const length = (s: string) => Array.from(segmenter.segment(s)).length;
            const count = length(paragraph);
            if (count <= 48) return displayLine(paragraph);
            const limit = Math.ceil(count / Math.ceil(count / 48)) + 3;
            for (const word of paragraph.split(" ")) {
              const last = lines.length - 1;
              const next = lines[last] ? lines[last] + " " + word : word;
              if (lines[last] && length(next) > limit) lines.push(word);
              else lines[last] = next;
            }
            return lines.map(displayLine).join("\\n");
          })
          .join("\\r");
        return [id, visual];
      })
      .filter((row) => row !== null)
  : [];
if (
  source.length &&
  (new Set(entries.map(([id]) => id)).size !== entries.length ||
    entries.length !== source.filter((row) => !/^\[(?:local)?var:\d+\]$/.test(row.english)).length)
)
  throw new Error("Incomplete or duplicate translation IDs");
const escapeField = (text: string) =>
  text.replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
const menuLabels = Array.from(menus, ([original, logical]) => [
  escapeField(original.trim()),
  escapeField(logical.split("\n").map(displayLine).join("\n")),
]);
const size = points.size <= 81 ? 512 : points.size <= 324 ? 1024 : 2048;
const cell = 56;
const canvas = createCanvas(size, size);
const context = canvas.getContext("2d");
context.font = '44px "Probe Hebrew"';
context.textAlign = "left";
context.textBaseline = "alphabetic";
context.direction = "ltr";
context.fillStyle = "white";
const glyphs: number[][] = [];
for (const [glyph, id] of points) {
  const index = glyphs.length;
  const columns = Math.floor(size / cell);
  const x = (index % columns) * cell;
  const y = Math.floor(index / columns) * cell;
  if (y + cell > size) throw new Error("Hebrew atlas capacity exceeded");
  const metrics = context.measureText(glyph);
  const left = 10;
  const baseline = 38;
  context.fillText(glyph, x + left, y + baseline);
  const bearing = Math.floor(left - metrics.actualBoundingBoxLeft);
  const top = Math.floor(baseline - metrics.actualBoundingBoxAscent);
  const right = Math.ceil(left + metrics.actualBoundingBoxRight);
  const bottom = Math.ceil(baseline + metrics.actualBoundingBoxDescent);
  if (bearing < 4 || top < 4 || right + 4 > cell || bottom + 4 > cell) {
    throw new Error(`Glyph outside its atlas cell: ${glyph}`);
  }
  glyphs.push([
    id,
    x + bearing,
    y + top,
    right - bearing,
    bottom - top,
    bearing - left,
    baseline - top,
    metrics.width,
  ]);
}

const original = context.getImageData(0, 0, size, size);
const sdf = context.createImageData(size, size);
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const offset = (y * size + x) * 4;
    const inside = original.data[offset + 3] >= 128;
    let distance = 5;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const px = x + dx;
        const py = y + dy;
        if (px < 0 || px >= size || py < 0 || py >= size) continue;
        const candidate = original.data[(py * size + px) * 4 + 3] >= 128;
        if (inside !== candidate) distance = Math.min(distance, Math.hypot(dx, dy));
      }
    }
    sdf.data.fill(255, offset, offset + 3);
    sdf.data[offset + 3] = 128 + Math.sign(inside ? 1 : -1) * (distance - 0.5) * 25;
  }
}
fs.mkdirSync(destination, { recursive: true });
fs.writeFileSync(
  path.join(destination, "glyphs.tsv"),
  glyphs.map((row) => row.join("\t")).join("\n")
);
fs.writeFileSync(path.join(destination, "probe.txt"), [menu, subtitle].join("\n"));
fs.writeFileSync(
  path.join(destination, "translations.tsv"),
  entries.map((row) => row.join("\t")).join("\n")
);
fs.writeFileSync(
  path.join(destination, "menu.tsv"),
  menuLabels.map((row) => row.join("\t")).join("\n")
);
fs.writeFileSync(
  path.join(destination, "coverage.json"),
  JSON.stringify(Object.fromEntries(points), null, 2)
);
fs.writeFileSync(path.join(destination, "glyph-mask.png"), canvas.toBuffer("image/png"));
context.putImageData(sdf, 0, 0);
fs.writeFileSync(path.join(destination, "atlas.png"), canvas.toBuffer("image/png"));
// Both display modes share the same logical text and visual glyph positions.
if (points.size >= 512) throw new Error("Glyphs overlap the unpointed marker range");
const plain = [];
for (const [cluster, code] of points) {
  const base = cluster.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu, "");
  if (base === cluster) continue;
  if (!points.has(base) || base.length !== 1) throw new Error("Missing base for " + cluster);
  plain.push(String.fromCodePoint(code) + "\t" + base);
}
fs.writeFileSync(path.join(destination, "plain.tsv"), plain.join("\n"));
