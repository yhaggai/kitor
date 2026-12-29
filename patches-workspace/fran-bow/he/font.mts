import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import ot from "opentype.js";
import { gameText } from "./display.mts";

interface Position {
  g: number;
  ax: number;
  dx: number;
  dy: number;
}
interface Run {
  addText(s: string): void;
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

const hb: HB = await createRequire(import.meta.url)("harfbuzzjs");
const directory = "../../curse-of-monkey-island/he/hd/fonts/";
const bytes = readFileSync(directory + "DavidLibre-Bold.ttf");
const original = ot.parse(Uint8Array.from(bytes).buffer);
const face = hb.createFont(hb.createFace(hb.createBlob(bytes), 0));
const input = readFileSync("Hebrew.txt", "utf8");
const scenes: Record<string, string> = JSON.parse(readFileSync("scenes.json", "utf8"));
const extra = Object.entries(scenes)
  .map(([key, value]) => key + "|" + gameText(value).replaceAll("\n", "[break]"))
  .join("\n");
const combined = input + extra;
const marks = /[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+/gu;
const clusters = [
  ...new Set([...combined.matchAll(marks)].map((m) => m[0].normalize("NFC"))),
].sort();
if (clusters.length > 6400 || /[\ue000-\uf8ff]/u.test(combined))
  throw Error("Private glyph range conflict");
const map = new Map(clusters.map((s, i) => [s, String.fromCodePoint(0xe000 + i)]));
const encode = (text: string) => text.replace(marks, (s) => map.get(s.normalize("NFC"))!);
const encoded = encode(input);
if (/[\u0591-\u05bd\u05bf\u05c1\u05c2]/u.test(encode(combined))) throw Error("Unattached marks");
const glyphs = [new ot.Glyph({ name: ".notdef", advanceWidth: 1024, path: new ot.Path() })];
function add(code: number, text: string) {
  const run = hb.createBuffer();
  run.addText(text);
  run.guessSegmentProperties();
  hb.shape(face, run);
  const path = new ot.Path();
  let width = 0;
  for (const { g, ax, dx, dy } of run.json()) {
    if (!g) throw Error("Missing source glyph " + text);
    for (const cmd of original.glyphs.get(g).path.commands) {
      const c = { ...cmd };
      if ("x" in c) {
        c.x += width + dx;
        c.y += dy;
      }
      if ("x1" in c) {
        c.x1 += width + dx;
        c.y1 += dy;
      }
      if ("x2" in c) {
        c.x2 += width + dx;
        c.y2 += dy;
      }
      path.commands.push(c);
    }
    width += ax;
  }
  run.destroy();
  glyphs.push(
    new ot.Glyph({
      name: "uni" + code.toString(16).padStart(4, "0"),
      unicode: code,
      advanceWidth: width,
      path,
    })
  );
}
for (const c of " ABCDHxאבגדהוזחטיכלמנסעפצקרשתךםןףץ־׳״") add(c.charCodeAt(0), c);
for (const [text, c] of map) add(c.charCodeAt(0), text);
const font = new ot.Font({
  familyName: "Fran Hebrew",
  styleName: "Bold",
  createdTimestamp: 1609459200,
  copyright: original.names.copyright.en,
  license: "SIL Open Font License 1.1",
  unitsPerEm: original.unitsPerEm,
  ascender: original.ascender,
  descender: original.descender,
  glyphs,
});
const out = font.toArrayBuffer();
// opentype.js always stamps head.modified with wall time. Use the same
// fixed epoch as head.created, then update the table and file checksums.
const view = new DataView(out);
function checksum(start: number, length: number) {
  let sum = 0;
  for (let i = start; i < start + length; i += 4) sum = (sum + view.getUint32(i)) >>> 0;
  return sum;
}
let head = 0;
for (let i = 0; i < view.getUint16(4); i++) {
  const record = 12 + 16 * i;
  if (view.getUint32(record) !== 0x68656164) continue;
  head = view.getUint32(record + 8);
  view.setUint32(head + 8, 0);
  view.setBigUint64(head + 28, view.getBigUint64(head + 20));
  view.setUint32(record + 4, checksum(head, view.getUint32(record + 12)));
  view.setUint32(head + 8, (0xb1b0afba - checksum(0, out.byteLength)) >>> 0);
  break;
}
if (!head || checksum(0, out.byteLength) !== 0xb1b0afba) throw Error("Invalid font checksum");
const check = ot.parse(out);
for (const c of map.values()) if (!check.charToGlyphIndex(c)) throw Error("Missing compiled glyph");
mkdirSync("build", { recursive: true });
writeFileSync("build/FranHebrew.otf", Buffer.from(out));
writeFileSync("build/Hebrew.txt", encoded);
writeFileSync("build/clusters.json", JSON.stringify(Object.fromEntries(map), null, 2));
console.log("Pointed glyphs", clusters.length);

writeFileSync("build/FranScenes.txt", encode(extra));
