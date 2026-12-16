import { readFileSync, writeFileSync } from "node:fs";
import bidiFactory from "bidi-js";
import { clusters, glyph, split } from "./glyph.ts";
import { dir, objects, rebuild } from "./unity.ts";

const bidi = bidiFactory();
export function extend(dest: string) {
  const file = "sharedassets0.assets";
  const asset = readFileSync(dir + file);
  const list = objects(asset);
  const get = (id: number) => Buffer.from(list.find((e) => e.id === id)!.data);
  const font = get(40),
    tex = get(19),
    mat = get(6);
  const raw = readFileSync(dir + file + ".resS");
  const n = font.readInt32LE(200),
    end = 204 + 36 * n;
  const width = 2048,
    height = 4096;
  if (
    n !== 536 ||
    font.readFloatLE(184) !== 2048 ||
    tex.readUInt32LE(124) !== width * 2048 ||
    tex.readInt32LE(64) !== 1
  )
    throw Error("unexpected atlas");
  const old = raw.subarray(tex.readUInt32LE(120), tex.readUInt32LE(120) + width * 2048);
  const added = Buffer.alloc(width * 2048);
  const records: Buffer[] = [];
  let u = 10,
    v = 2058,
    rowH = 0;
  for (const [i, c] of clusters.entries()) {
    const { x, y, w, h, left, top, advance, pixels } = glyph(c);
    if (u + w + 10 > width) {
      u = 10;
      v += rowH + 18;
      rowH = 0;
    }
    if (v + h + 10 > height) throw Error("full atlas");
    const record = Buffer.alloc(36);
    record.writeInt32LE(0xe000 + i);
    [u, v, w, h, left, top, advance, 1].forEach((value, j) => {
      record.writeFloatLE(value, 4 + j * 4);
    });
    records.push(record);
    const alpha = (a: number, b: number) => pixels[((y + b) * 220 + x + a) * 4 + 3]! / 255;
    for (let j = -7; j < h + 7; j++)
      for (let k = -7; k < w + 7; k++) {
        const a = alpha(k, j);
        const inside = a >= 0.5;
        let dist = 7;
        for (let dy = -6; dy <= 6; dy++)
          for (let dx = -6; dx <= 6; dx++) {
            const r = dx * dx + dy * dy;
            if (!r || r > (dist + 0.5) ** 2) continue;
            const other = alpha(k + dx, j + dy);
            const diff = inside ? 1 - other : other;
            if (diff > 0) dist = Math.min(dist, Math.sqrt(r) + 0.5 - diff);
          }
        if (a > 0 && a < 1) dist = Math.min(dist, Math.abs(a - 0.5));
        added[(height - 1 - v - j) * width + u + k] = Math.min(
          255,
          Math.max(0, Math.round(127.5 + ((inside ? 1 : -1) * dist * 255) / 12))
        );
      }
    u += w + 18;
    rowH = Math.max(rowH, h);
  }
  font.writeInt32LE(n + records.length, 116);
  font.writeInt32LE(n + records.length, 200);
  font.writeFloatLE(height, 184);
  tex.writeInt32LE(height, 56);
  tex.writeInt32LE(width * height, 60);
  tex.writeUInt32LE(raw.length, 120);
  tex.writeUInt32LE(width * height, 124);
  mat.writeFloatLE(height, mat.indexOf("_TextureHeight") + 16);
  const updated = Buffer.concat([font.subarray(0, end), ...records, font.subarray(end)]);
  writeFileSync(dest + file + ".resS", Buffer.concat([raw, added, old]));
  writeFileSync(
    dest + file,
    rebuild(
      asset,
      new Map([
        [40, updated],
        [19, tex],
        [6, mat],
      ])
    )
  );
}

const slots = new Map(clusters.map((c, i) => [c, String.fromCharCode(0xe000 + i)]));
export function visual(s: string) {
  return s
    .split("\n")
    .map((line) => {
      if (!/[\u0590-\u05ff]/.test(line)) return line;
      const parts = split(line);
      const proxy = parts
        .map((c) => {
          if (slots.has(c)) return c[0];
          if (c.length !== 1 || /[\u0590-\u05ff\ue000-\uf8ff]/.test(c))
            throw Error("Unmapped cluster " + c);
          return c;
        })
        .join("");
      const levels = bidi.getEmbeddingLevels(proxy, "rtl");
      const mirrored = bidi.getMirroredCharactersMap(proxy, levels.levels);
      return bidi
        .getReorderedIndices(proxy, levels)
        .map((i) => mirrored.get(i) ?? slots.get(parts[i]!) ?? parts[i])
        .join("");
    })
    .join("\n");
}
