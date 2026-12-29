import assert from "node:assert/strict";
import type { unpack } from "./archive.ts";
import { pointed } from "./clusters.ts";
import { environment } from "./environment.ts";
import { book, keypad } from "./gospel.ts";
import { drawings } from "./hebrew-glyphs.ts";
import { guideFont, startup } from "./overlay.ts";
import { toolbar } from "./toolbar.ts";

function lettering(text: string, w: number, h: number) {
  const letters = [...text].reverse().map((c) => drawings[c]);
  const width = letters.reduce((n, [, pattern]) => n + pattern.split("/")[0].length + 1, -1);
  assert(width <= w);
  const pixels = new Set<number>();
  let x = Math.floor((w - width) / 2);
  for (const [top, pattern] of letters) {
    const lines = pattern.split("/");
    lines.forEach((line, i) => {
      [...line].forEach((c, j) => {
        if (c === "#") pixels.add((Math.ceil((h - 7) / 2) + 7 - top + i) * w + x + j);
      });
    });
    x += lines[0].length + 1;
  }
  assert([...pixels].every((i) => i >= 0 && i < w * h));
  return pixels;
}
export function menu(files: ReturnType<typeof unpack>) {
  const get = (name: string) => files.get(name)!.bytes;
  const game = get("game28.dta");
  startup(game);
  guideFont(game);
  // Fixed-width strings in compiled selector scripts. Preserve the source .tra.
  for (const [name, expected] of [
    ["game28.dta", 13],
    ["room27.crm", 1],
  ] as const) {
    const b = get(name);
    const matches = [...b.toString("latin1").matchAll(/(?:Hungarian|Magyar)(?=\0)/g)];
    assert.equal(matches.length, expected);
    for (const m of matches) {
      b.fill(0, m.index, m.index + m[0].length);
      b.write("Hebrew", m.index, "ascii");
    }
  }
  // AGS script 2376766, language-specific setup. Use the WFN slots and
  // the ten localized book slots.
  const start = 2376766 + 20 + 40032;
  const values = new Map<number, number>([
    [40, 0],
    [41, 1],
    [34, 2],
    [42, 3],
    [36, 4],
    [37, 5],
    [43, 7],
    [39, 8],
  ]);
  for (let k = 46334; k < 47095; k++) {
    const offset = start + 4 * k;
    if (game.readInt32LE(offset - 8) !== 6 || game.readInt32LE(offset - 4) !== 3) continue;
    const from = game.readInt32LE(offset);
    if (!values.has(from)) continue;
    game.writeInt32LE(values.get(from)!, offset);
    values.delete(from);
  }
  assert.equal(values.size, 0, [...values.keys()].join(","));
  // The compiled script keeps extra copies of the language name. Use an
  // unused pair of literals for the UTF-8 button caption and its comparisons.
  for (const [code, pool, old, space, words] of [
    [23088, 1389436, 1476248, 1431506, [199785, 339555, 339613]],
    [2416818, 2664218, 2664982, 2664867, [50583, 51014]],
  ] as const) {
    const caption = pointed("עברית");
    assert.equal(caption.length, 10);
    assert.equal(game.toString("ascii", space, space + 6), "Hebrew");
    caption.copy(game, space);
    game[space + caption.length] = 0;
    for (const word of words) {
      assert.equal(game.readUInt32LE(code + word * 4), old - pool);
      game.writeUInt32LE(space - pool, code + word * 4);
    }
  }
  const idx = get("sprindex.dat"),
    set = get("acsprset.spr");
  toolbar(set, idx);
  book(set, idx);
  keypad(set, idx);
  environment(set, idx);
  const count = idx.readUInt32LE(20);
  for (let i = 6022; i <= 6031; i++) {
    const offset = Number(idx.readBigUInt64LE(24 + 4 * count + 8 * i));
    const width = set.readUInt16LE(offset + 4),
      height = set.readUInt16LE(offset + 6);
    if (i === 6031) {
      assert.equal(set.readUInt32LE(offset + 8), 68 * 22 * 4);
      const mask = lettering("עברית", width, height);
      for (let y = 6; y <= 15; y++)
        for (let x = 10; x <= 56; x++) {
          const p = y * width + x,
            at = offset + 12 + p * 4;
          const color = mask.has(p)
            ? 0xffffdb87
            : mask.has(p - width) || mask.has(p - 1)
              ? 0xff9f4819
              : 0xff0b0806;
          set.writeUInt32LE(color, at);
        }
    } else {
      assert.equal(set[offset + 1], 33);
      const at = offset + 12 + 4 * (set[offset + 2] + 1);
      assert.equal(set.readUInt32LE(at - 4), width * height);
      const mask = lettering(
        ["יציאה", "טעינה", "התחלה"][Math.floor((i - 6022) / 3)],
        width,
        height
      );
      for (let p = 0; p < width * height; p++)
        set[at + p] = mask.has(p) ? 4 : mask.has(p - 1) || mask.has(p - width) ? 3 : 0;
    }
  }
}
