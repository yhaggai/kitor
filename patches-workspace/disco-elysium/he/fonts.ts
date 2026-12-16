import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { load, type TypeTreeObject } from "unity-asset-reader";
import { decodeImage } from "unity-asset-reader-texture";
import { fontAt, textureBytes } from "./textures.ts";
import { rewriteBundle, serialize } from "./unity.ts";

const pad = 20;
// Compute the distance to each colour. Horizontal distances beyond the
// padding already saturate the alpha range, so the vertical search is bounded.
function distance(mask: Uint8ClampedArray, width: number, height: number, inside: boolean) {
  const horizontal = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    let left = pad + 1;
    let right = pad + 1;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      left = mask[4 * i + 3] > 127 === inside ? 0 : Math.min(pad + 1, left + 1);
      horizontal[i] = left;
    }
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      right = Math.min(horizontal[i], right + 1);
      horizontal[i] = right * right;
    }
  }
  const result = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let best = (pad + 1) ** 2;
      for (let row = Math.max(y - pad, 0); row <= Math.min(y + pad, height - 1); row++) {
        best = Math.min(best, horizontal[row * width + x] + (row - y) ** 2);
      }
      result[y * width + x] = Math.sqrt(best);
    }
  return result;
}

function glyphMask(fonts: ReturnType<typeof fontAt>[], code: number) {
  const triangle = code === 0x25bc;
  const font = triangle ? fonts[0] : fonts.find((f) => f.hasGlyphForCodePoint(code));
  assert(font, `Missing glyph U+${code.toString(16)}`);
  const glyph = font.glyphForCodePoint(code);
  const scale = 256 / font.unitsPerEm;
  const box = glyph.bbox;
  const left = triangle ? 0 : Math.floor(box.minX * scale);
  const top = triangle ? 128 : Math.ceil(box.maxY * scale);
  const width = triangle ? 144 : Math.ceil(box.maxX * scale) - left;
  const height = triangle ? 128 : top - Math.floor(box.minY * scale);
  const advance = triangle ? 160 : glyph.advanceWidth * scale;
  const canvas = createCanvas(width + 2 * pad, height + 2 * pad);
  const ctx = canvas.getContext("2d");
  ctx.translate(pad - left, pad + top);
  if (triangle) ctx.fill(new Path2D("M0 -128 L144 -128 L72 0 Z"));
  else {
    ctx.scale(scale, -scale);
    ctx.fill(new Path2D(glyph.path.toSVG()));
  }
  const mask = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const outside = distance(mask, canvas.width, canvas.height, false);
  const inside = distance(mask, canvas.width, canvas.height, true);
  const sdf = Buffer.alloc(inside.length);
  for (let i = 0; i < sdf.length; i++)
    sdf[i] = Math.max(0, Math.min(255, 128 + ((outside[i] - inside[i]) * 127) / pad));
  return { width, height, advance, left, top, sdf };
}

export async function fontBundle(source: Buffer, strings: string[], path: string) {
  const assets = [...load(source).assets()];
  const obj = assets.find((a) => a.type === "MonoBehaviour");
  const texture = assets.find((a) => a.type === "Texture2D");
  assert(obj && texture);
  const tree = obj.reader.readTypeTree();
  assert(tree.m_AtlasWidth === 4096 && tree.m_AtlasHeight === 4096);
  const { rgba, width, height } = await decodeImage(texture);
  assert(width === 4096 && height === 4096);
  const atlas = Buffer.alloc(8192 * 4096);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) atlas[(4095 - y) * 8192 + x] = rgba[(y * width + x) * 4 + 3];
  const fonts = [fontAt(path, 600), fontAt(join(import.meta.dirname, "NotoSans.ttf"))];
  const chars = tree.m_CharacterTable as TypeTreeObject[];
  const glyphs = tree.m_GlyphTable as TypeTreeObject[];
  const existing = new Set(chars.map((c) => c.m_Unicode));
  const required = new Set<number>();
  for (let code = 0x5d0; code <= 0x5ea; code++) required.add(code);
  for (const value of strings)
    for (const ch of value) if (!/\s/u.test(ch)) required.add(ch.codePointAt(0)!);
  const added = [...required].filter((c) => !existing.has(c)).sort((a, b) => a - b);
  let x = 4096,
    y = 0,
    rowHeight = 0;
  for (const [i, code] of added.entries()) {
    const { width: w, height: h, advance, left, top, sdf } = glyphMask(fonts, code);
    const stride = w + pad * 2,
      rows = h + pad * 2;
    if (x + stride > 8192) {
      x = 4096;
      y += rowHeight;
      rowHeight = 0;
    }
    assert(x + stride <= 8192 && y + rows <= 4096, "Atlas capacity exceeded");
    for (let row = 0; row < rows; row++)
      sdf.copy(atlas, (y + rows - 1 - row) * 8192 + x, row * stride, (row + 1) * stride);
    const index = 10000 + i;
    glyphs.push({
      m_Index: index,
      m_Metrics: {
        m_Width: w,
        m_Height: h,
        m_HorizontalBearingX: left,
        m_HorizontalBearingY: top,
        m_HorizontalAdvance: advance,
      },
      m_GlyphRect: { m_X: x + pad, m_Y: y + pad, m_Width: w, m_Height: h },
      m_Scale: 1,
      m_AtlasIndex: 0,
    });
    chars.push({ m_ElementType: 1, m_Unicode: code, m_GlyphIndex: index, m_Scale: 1 });
    x += stride;
    rowHeight = Math.max(rowHeight, rows);
  }
  tree.m_AtlasWidth = 8192;
  tree.m_AtlasPopulationMode = 0;
  const changes = new Map([
    [obj.reader.pathId, serialize(obj.reader, tree)],
    [texture.reader.pathId, textureBytes(texture, 8192, 4096, atlas, 1)],
  ]);
  for (const asset of assets) {
    if (asset.type !== "Material") continue;
    const material = asset.reader.readTypeTree();
    const props = material.m_SavedProperties as TypeTreeObject;
    for (const pair of props.m_Floats as [string, number][])
      if (pair[0] === "_TextureWidth") pair[1] = 8192;
    changes.set(asset.reader.pathId, serialize(asset.reader, material));
  }
  const output = rewriteBundle(source, changes);
  const check = [...load(output).assets()].find((a) => a.type === "MonoBehaviour");
  assert(check);
  const reopened = check.reader.readTypeTree();
  const actual = new Set((reopened.m_CharacterTable as TypeTreeObject[]).map((c) => c.m_Unicode));
  assert(
    [...required].every((c) => actual.has(c)),
    "Missing compiled glyphs"
  );
  return { output, glyphs: added.length };
}
