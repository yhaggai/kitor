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

const [sourceArg, outputArg, glyphFile] = process.argv.slice(2);
const source = resolve(sourceArg);
const output = resolve(outputArg);
if (existsSync(output)) throw Error("Use a fresh isolated output directory");
const originalText = readFileSync(join(source, "Resource/RESOURCE.003"));
const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");
if (sha256(originalText) !== "5738084d1d6626bcb575ad0bcff5e8ead9d981490497944dde86891a907b3b1b")
  throw Error("Unexpected Steam text resource");
const originalFont = readFileSync(join(source, "Resource/RESOURCE.000"));
if (originalFont.length !== 110716101) throw Error("Unexpected Steam font archive size");
type Glyph = { cluster: string; width: number; top: number; height: number; pixels: string };
const glyphs: Glyph[] = JSON.parse(readFileSync(glyphFile, "utf8"));
const phrase = process.argv[5] ?? "קוֹרְאִים לִי בְּרַיֶאן.";
const stageNumber = Number(process.argv[6] ?? "100");
const record = Number(process.argv[7] ?? "501");
const slots = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz".slice(0, glyphs.length);
if (glyphs.length !== slots.length) throw Error("Unexpected sample glyph count");
const mapping = new Map(glyphs.map((g, i) => [g.cluster, slots[i]]));
const visual = Array.from(
  new Intl.Segmenter("he", { granularity: "grapheme" }).segment(phrase),
  (x) => x.segment
)
  .reverse()
  .map((c) => {
    if (mapping.has(c)) return mapping.get(c);
    const base = c.replace(/[\u05b0-\u05bb\u05c7]/g, "");
    const vowel = c.match(/[\u05b0-\u05bb\u05c7]/g)?.join("") ?? "";
    if (vowel && mapping.has(base) && mapping.has(vowel))
      return mapping.get(base)! + mapping.get(vowel)!;
    return c;
  })
  .join("");
if (!/^[A-Za-z .,!?]+$/.test(visual)) throw Error("Unmapped cluster");
const font = Buffer.from(originalFont);
const h = font.readUInt32LE(10) === 4010 ? 10 : 20;
for (const [pixelsChunk, metricsChunk] of [
  [125, 126],
  [148, 149],
]) {
  const offset = font.readUInt32LE(h + pixelsChunk * 4);
  const capacity = font.readUInt32LE(h + (500 + pixelsChunk) * 4);
  const metaOffset = font.readUInt32LE(h + metricsChunk * 4);
  const metaSize = font.readUInt32LE(h + (500 + metricsChunk) * 4);
  if (metaSize !== 181 * 5) throw Error("Unexpected font metrics");
  const old = originalFont.subarray(offset, offset + capacity);
  const payload: Buffer[] = [];
  let used = 0;
  for (let index = 0; index < 181; index++) {
    const m = metaOffset + index * 5;
    let top = originalFont[m + 2],
      height = originalFont[m + 3],
      width = originalFont[m + 4];
    const start = originalFont.readUInt16LE(m);
    let data = old.subarray(start, start + height * width);
    if (index < glyphs.length) {
      const g = glyphs[index];
      top = g.top;
      height = g.height;
      width = g.width;
      data = Buffer.from(g.pixels, "base64");
    }
    if (data.length !== height * width || top + height > 28 || used + data.length > capacity)
      throw Error("Font chunk would overflow");
    font.writeUInt16LE(used, m);
    font[m + 2] = top;
    font[m + 3] = height;
    font[m + 4] = width;
    payload.push(data);
    used += data.length;
  }
  font.fill(255, offset, offset + capacity);
  Buffer.concat(payload).copy(font, offset);
  console.log("font", pixelsChunk, used, capacity);
}
const text = Buffer.from(originalText);
const stage = text.readUInt32LE(321 + stageNumber * 4);
const small = text.readUInt8(stage + 100000);
const offset = stage + 100003 + small * 41 + (record - 500) * 321; // stage100-large.501
const decoded = Buffer.from(text.subarray(offset, offset + 321));
for (let i = 0; i < 321; i++) decoded[i] -= text[i];
if (
  !decoded
    .toString("latin1")
    .startsWith(stageNumber === 100 ? "My name%s Brian." : "Please, don%t leave!")
)
  throw Error("Unexpected source cue");
const row = Buffer.alloc(321);
row.write(visual, "ascii");
for (let i = 0; i < 321; i++) text[offset + i] = (row[i] + text[i]) & 255;
mkdirSync(join(output, "Resource"), { recursive: true });
for (const entry of readdirSync(source))
  if (entry !== "Resource") symlinkSync(join(source, entry), join(output, entry));
for (const entry of readdirSync(join(source, "Resource"))) {
  const dest = join(output, "Resource", entry);
  if (entry.toUpperCase() === "RESOURCE.000") writeFileSync(dest, font);
  else if (entry.toUpperCase() === "RESOURCE.003") writeFileSync(dest, text);
  else symlinkSync(join(source, "Resource", entry), dest);
}
for (const [original, patched] of [
  [originalFont, font],
  [originalText, text],
]) {
  if (
    original.length !== patched.length ||
    !original.subarray(-5000).equals(patched.subarray(-5000))
  )
    throw Error("Detection tail changed");
}
console.log(phrase, visual, sha256(font), sha256(text));
