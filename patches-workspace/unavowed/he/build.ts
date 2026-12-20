import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { homedir } from "node:os";
import * as kit from "fontkit";
import ot from "opentype.js";
import sharp from "sharp";
import { catalog } from "./catalog.ts";
import { choiceLayout } from "./choices.ts";
import { creditNames } from "./credits.ts";
import { descriptionKeys, layoutDescription } from "./descriptions.ts";
import { documentLayout, documentPanels, patchPanels } from "./documents.ts";
import { glyphOrder } from "./glyph-order.ts";
import { lookupKey, separateLabels } from "./labels.ts";
import { drawButton, drawSettings, menu } from "./menu.ts";
import { clusters, visualClusters } from "./rtl.ts";
import { measureSpeech, wrapSpeech } from "./subtitles.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../sq6/he/patch.json", import.meta.url));

const root = process.argv[2];
assert(root?.startsWith("/private/tmp/unavowed-hebrew."));
const resources = "/Unavowed.app/Contents/Resources/";
const source =
  homedir() + "/Library/Application Support/Steam/steamapps/common/Unavowed" + resources;
const dest = root + resources;
assert(/^\/private\/tmp\/unavowed-hebrew\.[a-zA-Z0-9]+$/.test(root));
assert.equal(fs.realpathSync(dest), dest.slice(0, -1));
const config = dest + "acsetup.cfg";
const settings = fs.readFileSync(config, "latin1");
const choice = process.argv.includes("--plain") ? "translation=HebrewPlain" : "translation=Hebrew";
assert.equal(settings.match(/^\[misc\]$/gm)?.length, 1);
assert((settings.match(/^translation=/gm)?.length ?? 0) <= 1);
const updated = /^translation=/m.test(settings)
  ? settings.replace(/^translation=Hebrew(?:Plain)?$/m, choice)
  : settings.replace(/^(\[misc\])(\r?\n)/m, (_, section, nl) => section + nl + choice + nl);
assert(updated.split(/\r?\n/).includes(choice));
const data = fs.readFileSync(source + "ac2game.dat");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
assert.equal(sha(data), "e21c5c4d9c10e8d7688ecdbfeea6c06b29878b6f4a0d2d435e5c82b485a9ec41");
assert.equal(data.readUInt8(5), 30);
const hebrew = glyphOrder();
const existingGlyphs = hebrew.length;
const entries = catalog(hebrew);
const firstGlyph = 0xe000;
assert(hebrew.length <= 0xf900 - firstGlyph);
const base = kit.openSync("../../sq6/he/fonts/NotoSansHebrew.ttf") as kit.Font;
const face = base.getVariation({ wght: 500 });
const glyphs = [new ot.Glyph({ name: ".notdef", advanceWidth: 500, path: new ot.Path() })];
function add(text: string, unicode: number) {
  const path = new ot.Path();
  const run = face.layout(text);
  let advance = 0;
  for (const [i, g] of run.glyphs.entries()) {
    assert(g.id > 0, text);
    const pos = run.positions[i];
    const center = [(g.bbox.minX + g.bbox.maxX) / 2, (g.bbox.minY + g.bbox.maxY) / 2];
    const scale = pos.xAdvance === 0 ? 1.35 : 1;
    for (const { command, args } of g.path.commands) {
      const [x, y, a, b, c, d] = args.map((v, j) => {
        const offset = j % 2 ? pos.yOffset : advance + pos.xOffset;
        return Math.round(v + (v - center[j % 2]) * (scale - 1) + offset);
      });
      if (command === "moveTo") path.moveTo(x, y);
      else if (command === "lineTo") path.lineTo(x, y);
      else if (command === "quadraticCurveTo") path.quadraticCurveTo(x, y, a, b);
      else if (command === "bezierCurveTo") path.curveTo(x, y, a, b, c, d);
      else path.close();
    }
    advance += pos.xAdvance;
  }
  glyphs.push(
    new ot.Glyph({
      name: "uni" + unicode.toString(16).padStart(4, "0"),
      unicode,
      advanceWidth: advance,
      path,
    })
  );
}
for (let i = 32; i < 127; i++) add(String.fromCharCode(i), i);
for (const char of new Set([...creditNames].join(""))) {
  const code = char.codePointAt(0)!;
  if (code >= 127) add(char, code);
}
hebrew.forEach((s, i) => {
  add(s, firstGlyph + i);
  // User-entered names bypass the translation encoder. Share each base
  // outline with its Unicode letter without changing existing save codes.
  if (/^[א-ת]$/u.test(s)) glyphs.at(-1)!.addUnicode(s.charCodeAt(0));
});
const font = new ot.Font({
  familyName: "Unavowed Hebrew Proof",
  styleName: "Regular",
  unitsPerEm: 1000,
  ascender: 950,
  descender: -300,
  glyphs,
});
const bytes = Buffer.from(font.toArrayBuffer());
// Normalize the dates written by opentype.js and repair both checksums.
const head = bytes.readUInt32BE(bytes.indexOf("head") + 8);
bytes.fill(0, head + 20, head + 36);
bytes.writeUInt32BE(0, head + 8);
function checksum(buffer: Buffer) {
  let sum = 0;
  for (let i = 0; i < buffer.length; i += 4) sum = (sum + buffer.readUInt32BE(i)) >>> 0;
  return sum;
}
bytes.writeUInt32BE(checksum(bytes.subarray(head, head + 56)), bytes.indexOf("head") + 4);
bytes.writeUInt32BE((0xb1b0afba - checksum(bytes)) >>> 0, head + 8);
fs.writeFileSync("proof.otf", bytes);
const built = ot.loadSync("proof.otf");
const bounds = hebrew.map((s, i) => {
  const glyph = built.charToGlyph(String.fromCharCode(firstGlyph + i));
  assert(glyph.index);
  const label = [...s].map((c) => c.charCodeAt(0).toString(16)).join("+");
  return {
    label,
    codepoint: firstGlyph + i,
    bounds: glyph.getBoundingBox(),
    path: glyph.getPath(48 - glyph.advanceWidth! * 0.031, 66, 62).toPathData(2),
  };
});
fs.writeFileSync(
  "bounds.json",
  JSON.stringify(
    bounds.map(({ path, ...b }) => b),
    null,
    2
  )
);
const cells = bounds.map(
  ({ label, path }, i) =>
    `<g transform="translate(${(i % 8) * 115} ${Math.floor(i / 8) * 110})"><path stroke="#9bb6cc" d="M0 66h106 M0 29h106"/><path d="${path}"/><text x="4" y="101" font-size="10">${label}</text></g>`
);
await sharp(
  Buffer.from(
    `<svg width="920" height="${Math.ceil(bounds.length / 8) * 110}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/>${cells.join("")}</svg>`
  )
)
  .png()
  .toFile("sheet.png");
const number = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeInt32LE(n);
  return b;
};
const key = Buffer.from("Avis Durgan");
const encrypt = (b: Buffer) => Buffer.concat([number(b.length), b.map((v, i) => v + key[i % 11])]);
const block = (id: number, ...parts: Buffer[]) => {
  const b = Buffer.concat(parts);
  return Buffer.concat([number(id), number(b.length), b]);
};
const native = process.argv.includes("--native");
const glyphMap = new Map(hebrew.map((s, i) => [s, String.fromCharCode(firstGlyph + i)]));
function encode(s: string) {
  const prefix = s.match(/^&\d+ /)?.[0] ?? "";
  const lines = s
    .slice(prefix.length)
    .split("[")
    .map((line) => {
      const chars = native ? clusters(line) : visualClusters(line);
      const mirrored: Record<string, string> = {
        "(": ")",
        ")": "(",
        "<": ">",
        ">": "<",
      };
      return chars
        .map((c) => {
          if (!native && mirrored[c]) return mirrored[c];
          if (c.charCodeAt(0) < 128) return c;
          const glyph = glyphMap.get(c);
          assert(glyph, c);
          return glyph;
        })
        .join("");
    });
  return Buffer.from(prefix + lines.join("["));
}
const inventory = new Set<string>(
  fs
    .readFileSync("inventory.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const row = JSON.parse(line);
      return lookupKey(row.id, row.english);
    })
);
const protectedTokens = (text: string) =>
  text.match(/^&\d+ |\$[A-Za-z_][A-Za-z_0-9]*|%[.\d]*[disf]|\[+|\d+/g) ?? [];
// The room script submits each partial English caption for translation.
// Complete lines stay fixed while each new line grows in logical order.
function captionFrames() {
  const frames = new Map<string, string>();
  for (const [id, [source, translation]] of Object.entries(entries)) {
    if (!id.startsWith("room") || !/^[^[]+\[[^[]+\[(One year .*ago|\d+:\d+pm)$/.test(source))
      continue;
    const lines = translation.split("[");
    let before = "";
    for (const [index, line] of source.split("[").entries()) {
      const glyphs = clusters(lines[index]);
      for (let n = 1; n <= line.length; n++) {
        const key = before + line.slice(0, n);
        if (inventory.has(key)) continue;
        // The two flashback dates share their first eight typed letters.
        let count = Math.ceil((glyphs.length * n) / line.length);
        if (line.startsWith("One year")) {
          const year = clusters("לִפְנֵי שָׁנָה").length;
          count =
            n <= 8
              ? Math.ceil((year * n) / 8)
              : year + Math.floor(((glyphs.length - year) * (n - 8)) / (line.length - 8));
        }
        const visible = line.endsWith("pm") ? line.slice(0, n) : glyphs.slice(0, count).join("");
        const value = [...lines.slice(0, index), visible].join("[");
        assert(!frames.has(key) || frames.get(key) === value, key);
        frames.set(key, value);
      }
      before += line + "[";
      if (index < 2 && !inventory.has(before))
        frames.set(before, lines.slice(0, index + 1).join("[") + "[");
    }
  }
  return frames;
}
const frames = captionFrames();
for (const [id, [en, he]] of Object.entries(entries)) {
  assert(inventory.has(lookupKey(id, en)), id);
  assert.deepEqual(protectedTokens(en), protectedTokens(he), en);
}
const namePhrases = Object.values(
  JSON.parse(fs.readFileSync("names.json", "utf8")) as Record<string, Record<string, unknown>>
)
  .filter((row) => row.status === "audio reviewed")
  .flatMap((row) => Object.keys(row).filter((key) => /[א-ת]/.test(key) && key.includes(" ")));
const measureSubtitle = measureSpeech(built, glyphMap);
const descriptions = descriptionKeys(
  fs
    .readFileSync("inventory.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
);
const controls = JSON.parse(fs.readFileSync("gui-controls.json", "utf8"));
const documents = new Map<string, string>();
for (const { paths, width, size } of documentPanels(controls)) {
  const measure = measureSpeech(built, glyphMap, size);
  for (const n of new Set(paths.flat())) {
    const id = "game28.dta." + n;
    documents.set(id, documentLayout(n, entries[id][1], measure, width));
  }
}
function dictionary(pointed: boolean) {
  const passages = Object.entries(entries).map(
    ([id, [en, he]]) =>
      [
        lookupKey(id, en),
        native
          ? he
          : (documents.get(id) ??
            (descriptions.actions.has(en)
              ? he
              : descriptions.keys.has(en)
                ? layoutDescription(he, measureSubtitle)
                : choiceLayout(
                    id,
                    wrapSpeech(he, measureSubtitle, undefined, namePhrases),
                    measureSubtitle
                  ))),
      ] as const
  );
  const pairs = [...passages, ...frames].flatMap(([en, he]) => {
    const display = pointed ? he : he.replace(/[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/gu, "");
    return [Buffer.from(en, "latin1"), encode(display)];
  });
  for (const name of creditNames) {
    assert(inventory.has(name), name);
    for (const char of name) assert(built.charToGlyph(char).index, char);
    pairs.push(Buffer.from(name, "latin1"), Buffer.from(name, "utf8"));
  }
  function string(value: string) {
    return Buffer.concat([number(Buffer.byteLength(value)), Buffer.from(value)]);
  }
  const options = Buffer.concat([number(1), string("encoding"), string("UTF-8")]);
  const tra = Buffer.concat([
    Buffer.from("AGSTranslation\0"),
    block(2, number(156899796), encrypt(Buffer.from("Unavowed"))),
    block(1, ...pairs.map(encrypt), number(0), number(0)),
    block(3, number(-1), number(-1), number(native ? 2 : 1)),
    number(0),
    Buffer.from("ext_sopts".padEnd(16, "\0")),
    number(options.length),
    number(0),
    options,
    number(-1),
  ]);
  const file = pointed ? "Hebrew.tra" : "HebrewPlain.tra";
  fs.writeFileSync(file, tra);
  const check = fs.readFileSync(file);
  let cursor = 31 + check.readUInt32LE(19);
  for (const pair of pairs) {
    const length = check.readUInt32LE(cursor);
    cursor += 4;
    assert.deepEqual(
      check.subarray(cursor, cursor + length).map((v, i) => v - key[i % 11]),
      pair
    );
    cursor += length;
  }
  assert.equal(check.readBigUInt64LE(cursor), 0n);
  console.log(file, pairs.length / 2, sha(check));
  return file;
}
const languages = [dictionary(true), dictionary(false)];
let p = 32;
let encodingOffset = -1;
const slots = [];
let panelWrites = new Map<number, number>();
const labelWrites = new Map<number, number>();
for (let i = 0; i < data.readUInt32LE(28); i++) {
  const e = data.indexOf(0, p);
  assert(e >= p);
  const name = data.toString("ascii", p, e);
  p = e + 18;
  const offset = Number(data.readBigUInt64LE(e + 2));
  const size = Number(data.readBigUInt64LE(e + 10));
  assert(offset + size <= data.length);
  for (const [id, [original, alias]] of separateLabels) {
    if (!id.startsWith(name + ".")) continue;
    const at = offset + Number(id.slice(name.length + 1));
    assert(at >= offset + 4 && at + original.length <= offset + size);
    assert.equal(data.readUInt32LE(at - 4), original.length);
    assert.equal(data.toString("ascii", at, at + original.length), original);
    assert.equal(entries[id][0], original);
    assert.equal(data.write(alias, at, "ascii"), original.length);
    labelWrites.set(at, original.length);
  }
  if (name === "game28.dta") {
    panelWrites = patchPanels(data, offset, controls);
    // AGS 3.6.1 converts UTF-8 lookup keys through the game's Windows
    // locale on macOS. Use raw source bytes with a UTF-8 translation.
    encodingOffset = offset + 102 + 49 * 4;
    assert.equal(data.readInt32LE(encodingOffset), 1252);
    data.writeInt32LE(0, encodingOffset);
  }
  if (!/^agsfnt\d+\.ttf$/i.test(name)) continue;
  slots.push(name);
  data.writeBigUInt64LE(BigInt(data.length), e + 2);
  data.writeBigUInt64LE(BigInt(bytes.length), e + 10);
}
assert.equal(slots.length, 18);
const plain = process.argv.includes("--plain");
const artwork = JSON.parse(fs.readFileSync("button-artwork.json", "utf8"));
const buttons = new Map<number, number>();
buttons.set(...(await drawSettings(data, plain, built, glyphMap)));
for (const [sprite, label] of menu) {
  const row = artwork.find((r: { sprite: number }) => r.sprite === sprite);
  const at = 86361361 + row.offset;
  buttons.set(
    at + 12,
    await drawButton(
      data,
      at,
      sprite,
      row.uses[0].state,
      plain ? label.replace(/\p{M}/gu, "") : label,
      built,
      glyphMap
    )
  );
}
const file = dest + "ac2game.dat";
fs.copyFileSync(source + "ac2game.dat", file + ".stage", fs.constants.COPYFILE_FICLONE);
const fd = fs.openSync(file + ".stage", "r+");
fs.writeSync(fd, data, 0, p, 0);
assert(encodingOffset > p);
fs.writeSync(fd, data, encodingOffset, 4, encodingOffset);
assert.equal(panelWrites.size, 7); // five labels and two shared line intervals
for (const [at, count] of panelWrites) fs.writeSync(fd, data, at, count, at);
assert.equal(labelWrites.size, separateLabels.size);
for (const [at, count] of labelWrites) fs.writeSync(fd, data, at, count, at);
for (const [at, count] of buttons) fs.writeSync(fd, data, at, count, at);
fs.writeSync(fd, bytes, 0, bytes.length, data.length);
fs.closeSync(fd);
assert(
  fs
    .readFileSync(file + ".stage")
    .subarray(p, data.length)
    .equals(data.subarray(p))
);
fs.renameSync(file + ".stage", file);
for (const name of languages) fs.copyFileSync(name, dest + name);
console.log(hebrew.length, sha(bytes), sha(fs.readFileSync(file)));
fs.writeFileSync(config + ".stage", updated, "latin1");
fs.renameSync(config + ".stage", config);
if (hebrew.length !== existingGlyphs) {
  const stage = `glyph-order.json.${process.pid}.stage`;
  fs.writeFileSync(stage, JSON.stringify(hebrew, null, 2) + "\n");
  fs.renameSync(stage, "glyph-order.json");
}
