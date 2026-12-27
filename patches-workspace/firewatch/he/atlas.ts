/// <reference path="../../truberbrook/he/bidi.d.ts" />
import { strict as assert } from "node:assert";
import bidiFactory from "bidi-js";
import { encode, fields, type objects } from "../../truberbrook/he/unity.ts";
import { glyph, split } from "./glyph.ts";

const bidi = bidiFactory();

export function extendFonts(
  list: ReturnType<typeof objects>,
  changes: Map<number, Buffer>,
  texts: string[]
) {
  const clusters = [...new Set(texts.flatMap(split).filter((c) => /[א-ת״׳־]/u.test(c)))].sort();
  const get = (id: number) => Buffer.from(list.find((item) => item.id === id)!.data);
  for (const { id, type, data } of list) {
    if (type !== 114) continue;
    const [name] = fields(data, 28, 1);
    if (!/^(Verlag|Futura PT).* SDF( ScreenBlend)?$/.test(name)) continue;
    const font = get(id);
    const faceOffset = 32 + encode(name).length;
    const [face] = fields(font, faceOffset, 1);
    const shift = faceOffset + encode(face).length - 72;
    const size = Math.round(font.readFloatLE(72 + shift) * 0.94);
    const width = font.readFloatLE(128 + shift);
    const oldHeight = font.readFloatLE(132 + shift);
    const height = oldHeight === 2048 ? 8192 : 4096;
    const added = Buffer.alloc(width * (height - oldHeight));
    const records: Buffer[] = [];
    let u = 10,
      v = oldHeight + 10,
      rowH = 0;
    for (const [i, c] of clusters.entries()) {
      const { x, y, w, h, left, top, advance, pixels } = glyph(c, size);
      if (u + w + 10 > width) {
        u = 10;
        v += rowH + 18;
        rowH = 0;
      }
      if (v + h + 10 > height) throw Error("full atlas");
      const record = Buffer.alloc(32);
      record.writeInt32LE(0xe000 + i);
      [u, v, w, h, left, top, advance].forEach((value, j) => {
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

    const textureId = font.readUInt32LE(144 + shift);
    const materialId = font.readUInt32LE(156 + shift);
    const texture = get(textureId);
    const material = get(materialId);
    const pixels = texture.length - width * oldHeight - 12;
    const count = font.readUInt32LE(168 + shift);
    assert.equal(count, font.readUInt32LE(124 + shift));
    assert.equal(texture.readUInt32LE(pixels - 4), width * oldHeight);
    assert.equal(texture.readUInt32LE(pixels - 64), oldHeight);

    const end = 172 + shift + count * 32;
    font.writeUInt32LE(count + records.length, 124 + shift);
    font.writeUInt32LE(count + records.length, 168 + shift);
    font.writeFloatLE(height, 132 + shift);
    texture.writeUInt32LE(height, pixels - 64);
    texture.writeUInt32LE(height * width, pixels - 60);
    texture.writeUInt32LE(height * width, pixels - 4);
    const property = material.indexOf("_TextureHeight");
    assert(property > 0);
    material.writeFloatLE(height, property + 16);
    changes.set(materialId, material);
    changes.set(
      textureId,
      Buffer.concat([texture.subarray(0, pixels), added, texture.subarray(pixels)])
    );
    changes.set(id, Buffer.concat([font.subarray(0, end), ...records, font.subarray(end)]));
  }
  const slots = new Map(clusters.map((c, i) => [c, String.fromCharCode(0xe000 + i)]));
  function visual(s: string): string {
    return s
      .split(/(\r\n|\r|\n)/)
      .map((line) => {
        if (!/[\u0590-\u05ff]/.test(line)) return line;
        if (line.startsWith("<i>") && !line.includes("</i>")) return "<i>" + visual(line.slice(3));
        const leadingClose = line.match(/^<\/(?:size|color|b|i)>/i);
        if (leadingClose) return leadingClose[0] + visual(line.slice(leadingClose[0].length));
        const trailingOpen = line.match(/<(?:size|color)=[^>]+>$/i);
        if (trailingOpen) return visual(line.slice(0, -trailingOpen[0].length)) + trailingOpen[0];
        // Keep TMP syntax intact. A styled phrase has its own direction,
        // while sprites behave like a single inline object.
        const parts = line
          .split(
            /(<(?:size|color|b|i)(?:=[^>]+)?>.*?<\/(?:size|color|b|i)>|<sprite=\d+>|\[\w+\])/gi
          )
          .flatMap((part, index) => (index % 2 ? [part] : split(part)));
        const proxy = parts
          .map((c) => {
            if (c.startsWith("<sprite=") || (c.startsWith("[") && c.length > 1)) return "\ufffc";
            if (c.startsWith("<") && c.length > 1) return "א";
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
          .map((i) => {
            const part = parts[i];
            const style = part.match(/^(<(size|color|b|i)(?:=[^>]+)?>)(.*)(<\/\2>)$/i);
            if (style) return style[1] + visual(style[3]) + style[4];
            return mirrored.get(i) ?? slots.get(part) ?? part;
          })
          .join("");
      })
      .join("");
  }
  return visual;
}
