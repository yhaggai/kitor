import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "csv-parse/sync";
import iconv from "iconv-lite";

type Glyph = { cluster: string; width: number; top: number; height: number; pixels: string };
type Row = { id: string; source: string; translation: string };
const [sourceArg, outputArg, glyphFile] = process.argv.slice(2);
const source = resolve(sourceArg);
const output = resolve(outputArg);
if (existsSync(output)) throw Error("Use a fresh isolated output directory");
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const originalText = readFileSync(join(source, "Resource/RESOURCE.003"));
const originalFont = readFileSync(join(source, "Resource/RESOURCE.000"));
if (
  hash(originalText) !== "5738084d1d6626bcb575ad0bcff5e8ead9d981490497944dde86891a907b3b1b" ||
  hash(originalFont) !== "75faf209b26388dde04090ec5063b60836789f410d2436f881192f4799fd4e75"
)
  throw Error("Expected owned Steam edition");
const glyphs: Glyph[] = JSON.parse(readFileSync(glyphFile, "utf8"));
if (glyphs.length !== 27) throw Error("Expected all Hebrew letter forms");
// Official Hollywood English byte-to-glyph mapping. These entries do not alias ASCII.
const slots = [
  [128, 94],
  [129, 108],
  [130, 54],
  [132, 139],
  [133, 96],
  [135, 95],
  [137, 140],
  [138, 97],
  [139, 141],
  [141, 98],
  [142, 144],
  [144, 102],
  [148, 142],
  [149, 99],
  [151, 100],
  [152, 143],
  [153, 147],
  [154, 109],
  [160, 53],
  [161, 55],
  [162, 56],
  [163, 57],
  [164, 40],
  [165, 86],
  [168, 84],
  [169, 114],
  [173, 82],
];
const encode = new Map(glyphs.map((g, i) => [g.cluster, slots[i][0]]));
const glyphByIndex = new Map(glyphs.map((g, i) => [slots[i][1], g]));
const reserved = new Set(slots.map((x) => x[0]));
const rows: Row[] = parse(readFileSync("dialogue.csv"), { columns: true });
const strip = (s: string) =>
  s
    .replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu, "")
    .replace(/[״“”„]/gu, '"')
    .replace(/[׳‘’]/gu, "%")
    .replace(/־/gu, "-")
    .replace(/…/gu, "...")
    .replace(/[—–]/gu, "-");
const glyphWidth = new Map(glyphs.map((g) => [g.cluster, g.width]));
// Overestimate advances because the original font can overlap adjacent glyphs.
// Wrap logical Hebrew before reordering each line independently.
function wrapLogical(text: string, maxWidth: number): string[] {
  const width = (s: string) =>
    Array.from(s).reduce((sum, c) => sum + (glyphWidth.get(c) ?? (c === " " ? 8 : 24)), 0);
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/ +/)) {
    const candidate = line ? line + " " + word : word;
    if (line && width(candidate) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  lines.push(line);
  return lines;
}
const logical = rows.map((r) => {
  const plain = strip(r.translation).replace(/\r?\n/g, " ");
  return r.id.includes("-large.") ? wrapLogical(plain, 900) : [plain];
});
const result = execFileSync("fribidi", ["--rtl", "--nopad", "--nobreak", "--clean"], {
  input: logical.flat().join("\n") + "\n",
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
}).split("\n");
if (result.at(-1) === "") result.pop();
if (result.length !== logical.reduce((sum, lines) => sum + lines.length, 0))
  throw Error("Bidi output did not preserve rows");
let visualIndex = 0;
const byId = new Map(
  rows.map((r, i) => {
    const visual = result.slice(visualIndex, visualIndex + logical[i].length).join("\n");
    visualIndex += logical[i].length;
    return [r.id, { ...r, visual }];
  })
);
const skipped: { id: string; reason: string }[] = [];
let written = 0;
const text = Buffer.from(originalText);
let previousEnd = text.readUInt32LE(321);
for (let stage = 0; stage < 0xff4 / 4; stage++) {
  const offset = text.readUInt32LE(321 + stage * 4);
  if (offset !== previousEnd || offset < 44411 || offset + 100003 > text.length) continue;
  const counts = stage ? offset + 100000 : 0x1135 + 20000;
  let cursor = stage ? counts + 3 : offset;
  const small = text.readUInt8(counts),
    large = text.readUInt16LE(counts + 1);
  previousEnd = cursor + small * 41 + large * 321;
  for (const [kind, count, size, base] of [
    ["small", small, 41, 1],
    ["large", large, 321, stage ? 500 : 1],
  ] as const) {
    for (let index = 0; index < count; index++, cursor += size) {
      const id = (stage ? "stage" + stage : "static0") + "-" + kind + "." + (base + index);
      const r = byId.get(id);
      if (!r) continue;
      byId.delete(id);
      const old = Buffer.from(originalText.subarray(cursor, cursor + size));
      for (let j = 0; j < size; j++) old[j] -= originalText[j];
      const end = old.indexOf(0);
      if (iconv.decode(old.subarray(0, end < 0 ? size : end), "cp850") !== r.source)
        throw Error("Unexpected source " + id);
      const bytes: number[] = [];
      let reason = "";
      for (const c of r.visual) {
        const mapped = encode.get(c);
        if (mapped !== undefined) {
          bytes.push(mapped);
          continue;
        }
        const data = iconv.encode(c, "cp850");
        if (data.length !== 1 || iconv.decode(data, "cp850") !== c || reserved.has(data[0])) {
          reason = "Unsupported character " + c;
          break;
        }
        bytes.push(data[0]);
      }
      if (reason || bytes.length >= size) {
        skipped.push({ id, reason: reason || "Row too long" });
        continue;
      }
      const row = Buffer.alloc(size);
      Buffer.from(bytes).copy(row);
      for (let j = 0; j < size; j++) text[cursor + j] = (row[j] + originalText[j]) & 255;
      written++;
    }
  }
}
if (previousEnd !== text.length || byId.size !== 0) throw Error("Incomplete source traversal");
const font = Buffer.from(originalFont);
const h = font.readUInt32LE(10) === 4010 ? 10 : 20;
for (const [pixelsChunk, metricsChunk] of [
  [125, 126],
  [148, 149],
]) {
  const offset = font.readUInt32LE(h + pixelsChunk * 4);
  const capacity = font.readUInt32LE(h + (500 + pixelsChunk) * 4);
  const meta = font.readUInt32LE(h + metricsChunk * 4);
  if (font.readUInt32LE(h + (500 + metricsChunk) * 4) !== 181 * 5)
    throw Error("Unexpected metrics");
  let used = 0;
  const payload: Buffer[] = [];
  for (let i = 0; i < 181; i++) {
    const m = meta + i * 5;
    let top = originalFont[m + 2],
      height = originalFont[m + 3],
      width = originalFont[m + 4];
    const start = originalFont.readUInt16LE(m);
    let pixels = originalFont.subarray(offset + start, offset + start + height * width);
    const glyph = glyphByIndex.get(i);
    if (glyph) {
      top = glyph.top;
      height = glyph.height;
      width = glyph.width;
      pixels = Buffer.from(glyph.pixels, "base64");
    }
    if (pixels.length !== height * width || top + height > 28 || used + pixels.length > capacity)
      throw Error("Font overflow");
    font.writeUInt16LE(used, m);
    font[m + 2] = top;
    font[m + 3] = height;
    font[m + 4] = width;
    payload.push(pixels);
    used += pixels.length;
  }
  font.fill(255, offset, offset + capacity);
  Buffer.concat(payload).copy(font, offset);
}
for (const [old, next] of [
  [originalFont, font],
  [originalText, text],
]) {
  if (
    old.length !== next.length ||
    !old.subarray(0, 5000).equals(next.subarray(0, 5000)) ||
    (old === originalFont && !old.subarray(-5000).equals(next.subarray(-5000)))
  )
    throw Error("Detection region changed");
}
mkdirSync(join(output, "Resource"), { recursive: true });
for (const entry of readdirSync(source))
  if (entry !== "Resource") symlinkSync(join(source, entry), join(output, entry));
for (const entry of readdirSync(join(source, "Resource"))) {
  const dest = join(output, "Resource", entry);
  if (entry.toUpperCase() === "RESOURCE.000") writeFileSync(dest, font);
  else if (entry.toUpperCase() === "RESOURCE.003") writeFileSync(dest, text);
  else symlinkSync(join(source, "Resource", entry), dest);
}
const report = { written, total: rows.length, skipped, fonts: hash(font), text: hash(text) };
writeFileSync(output + "-report.json", JSON.stringify(report, null, 2) + "\n");
console.log({
  written,
  total: rows.length,
  skipped: skipped.length,
  fonts: hash(font),
  text: hash(text),
});
