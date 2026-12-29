import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import ot from "opentype.js";

interface Position {
  g: number;
  ax: number;
  dx: number;
  dy: number;
}
interface Run {
  addText(s: string): void;
  setDirection(s: string): void;
  setScript(s: string): void;
  guessSegmentProperties(): void;
  json(): Position[];
  destroy(): void;
}
interface HB {
  createBlob(bytes: Buffer): unknown;
  createFace(blob: unknown, index: number): unknown;
  createFont(face: unknown): unknown;
  createBuffer(): Run;
  shape(font: unknown, buffer: Run): void;
}
type Block = [number, number, number, number, number, string, string?, string?, number?, string?];
type Spec = { layer?: boolean; mirror?: boolean; blocks: Block[] };
const dir = fileURLToPath(new URL(".", import.meta.url));
const target = join(dir, "../build/FranLabels");
mkdirSync(target, { recursive: true });
const bytes = readFileSync(
  join(dir, "../../../curse-of-monkey-island/he/hd/fonts/DavidLibre-Bold.ttf")
);
const hb: HB = await createRequire(import.meta.url)("harfbuzzjs");
const type = ot.parse(Uint8Array.from(bytes).buffer);
const face = hb.createFont(hb.createFace(hb.createBlob(bytes), 0));
const upm = type.unitsPerEm;
const labels: Record<string, Spec> = JSON.parse(readFileSync(join(dir, "labels.json"), "utf8"));
// The source stays fully pointed. Display rules only retain existing marks
// or supply an unpointed spelling with its necessary vowel letters.
type DisplayRules = {
  keep: string[];
  spell: Record<string, string>;
  keepIn: Record<string, string[]>;
};
const rules: DisplayRules = JSON.parse(readFileSync(join(dir, "display.json"), "utf8"));
const keep = new Set(rules.keep);
const unused = new Set([...keep, ...Object.keys(rules.spell)]);
const local = new Set(
  Object.entries(rules.keepIn).flatMap(([block, words]) => words.map((word) => block + "/" + word))
);
const marks = /[\u05b0-\u05bd\u05c1\u05c2\u05c7]/gu;
for (const [pointed, plain] of Object.entries(rules.spell)) {
  if (
    keep.has(pointed) ||
    !/^([א-ת׳]+)$/u.test(plain) ||
    pointed.replace(marks, "").replace(/[וי]/gu, "") !== plain.replace(/[וי]/gu, "")
  ) {
    throw Error("Invalid display spelling for " + pointed);
  }
}
function display(text: string, key: string, block: number) {
  return text.replace(/[א-ת\u05b0-\u05bd\u05c1\u05c2\u05c7׳]+/gu, (word) => {
    const plain = word.replace(marks, "");
    if (word === plain && !/^[א-ת]׳$/u.test(word))
      throw Error("Unpointed source at " + key + ":" + block + " " + word);
    unused.delete(word);
    const scope = key + ":" + block;
    if (rules.keepIn[scope]?.includes(word)) {
      local.delete(scope + "/" + word);
      return word;
    }
    return keep.has(word) ? word : (rules.spell[word] ?? plain);
  });
}
const rendered = Object.entries(labels).map(([key, spec]) => ({
  key,
  spec,
  lines: spec.blocks.map((b, i) => display(b[5], key, i)),
}));
if (unused.size || local.size)
  throw Error("Stale display rules " + [...unused, ...local].join(", "));
const index: { key: string; width: number; height: number }[] = JSON.parse(
  readFileSync(join(dir, "index.json"), "utf8")
);
const keys = new Set(index.map((row) => row.key));
if (keys.size !== index.length) throw Error("Duplicate sprite translation key");
for (const key of keys) {
  if (!Object.hasOwn(labels, key)) throw Error("Missing label " + key);
  if (!/^[a-zA-Z0-9_() &-]+$/.test(key)) throw Error("Invalid label filename " + key);
}
const cache = new Map<string, { width: number; run: Position[] }>();
function shape(s: string) {
  const existing = cache.get(s);
  if (existing) return existing;
  const buffer = hb.createBuffer();
  // Hebrew line direction. Preserve the internal order of any embedded digits.
  buffer.addText(
    s
      .normalize("NFC")
      .replace(/[0-9]+(?:\.[0-9]+)*|[a-zA-Z]+/g, (v) => Array.from(v).reverse().join(""))
  );
  buffer.setDirection("rtl");
  buffer.setScript("Hebr");
  buffer.guessSegmentProperties();
  hb.shape(face, buffer);
  const run = buffer.json();
  buffer.destroy();
  if (run.some((p) => p.g === 0)) throw Error("Unsupported glyph in " + s);
  const result = { run, width: run.reduce((total, p) => total + p.ax, 0) / upm };
  cache.set(s, result);
  return result;
}
const metrics: {
  key: string;
  block: number;
  size: number;
  lines: number;
  width: number;
  height: number;
}[] = [];
function layout(
  key: string,
  block: number,
  [x, y, w, h, max, text, ink = "362518", paper = "", rotation = 0, align = "center"]: Block
) {
  if (!text || !Number.isFinite(max) || max <= 0) throw Error(key + " invalid block");
  const pad = paper ? Math.min(w, h) * 0.045 : 0;
  let lines: string[] = [],
    size = max;
  const width = w - 2 * pad,
    height = h - 2 * pad;
  for (; size > 3; size -= 0.25) {
    lines = [];
    for (const para of text.split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const next = line ? line + " " + word : word;
        if (line && shape(next).width * size > width) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    if (
      lines.every((l) => shape(l).width * size <= width) &&
      ((lines.length - 1) * 1.1 + 1) * size <= height
    )
      break;
  }
  if (size <= 3) throw Error(key + " too small");
  metrics.push({ key, block, size, lines: lines.length, width: w, height: h });
  let svg = '<g transform="rotate(' + rotation + " " + (x + w / 2) + " " + (y + h / 2) + ')">';
  if (paper)
    svg +=
      '<rect fill="#' +
      paper +
      '" x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      Math.min(2, pad) +
      '"/>';
  let baseline = y + h * 0.5 - (lines.length - 1) * 0.55 * size + size * 0.22;
  for (const line of lines) {
    const { run, width: lineWidth } = shape(line);
    let pen =
      x + pad + (width - lineWidth * size) * (align === "right" ? 1 : align === "left" ? 0 : 0.5);
    let paths = "";
    for (const { g, ax, dx, dy } of run) {
      const path = type.glyphs
        .get(g)
        .getPath(pen + (dx * size) / upm, baseline - (dy * size) / upm, size);
      paths += path.toPathData(3);
      pen += (ax * size) / upm;
    }
    if (paths) svg += '<path fill="#' + ink + '" d="' + paths + '"/>';
    baseline += 1.1 * size;
  }
  return svg + "</g>";
}
for (const { key, spec, lines } of rendered) {
  const row = index.find((r) => r.key === key);
  if (!row || !spec.blocks.length) throw Error("Unknown or empty asset " + key);
  const { width: w, height: h } = row;
  const scale = w < 340 ? 4 : 2;
  let body = spec.blocks
    .map((b, i) => {
      const copy: Block = [...b];
      copy[5] = lines[i];
      return layout(key, i, copy);
    })
    .join("");
  if (spec.mirror) body = '<g transform="translate(' + w + ' 0) scale(-1 1)">' + body + "</g>";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w * scale +
    '" height="' +
    h * scale +
    '" viewBox="0 0 ' +
    w +
    " " +
    h +
    '">' +
    body +
    "</svg>";
  const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
  const dest = join(target, key + (spec.layer ? ".layer" : "") + ".png");
  const stale = join(target, key + (spec.layer ? "" : ".layer") + ".png");
  if (existsSync(stale)) unlinkSync(stale);
  writeFileSync(dest, png);
}
writeFileSync(join(target, "../asset-layout.json"), JSON.stringify(metrics, null, 2));
console.log("Typeset", Object.keys(labels).length, "of", index.length, "translation sprites");
