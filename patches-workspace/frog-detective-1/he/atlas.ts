import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { load, readBundle } from "unity-asset-reader";
import { dialogueGlyphs, layout } from "./rtl.ts";
import { rewriteBundle, serialize } from "./unity.ts";

assert(GlobalFonts.registerFromPath("PlaypenSansHebrew.ttf", "Playpen"));
let pad = 20;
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

function render(s: string, weight: number) {
  const ctx = createCanvas(800, 400).getContext("2d");
  ctx.font = weight + " 148px Playpen";
  ctx.textAlign = "left";
  ctx.fillText(s, 80, 240);
  const pixels = ctx.getImageData(0, 0, 800, 400).data;
  let l = 400,
    r = 0,
    t = 400,
    b = 0;
  for (let i = 0; i < 320000; i++)
    if (pixels[4 * i + 3] > 80) {
      const x = i % 800,
        y = Math.floor(i / 800);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  assert(l >= pad && r < 800 - pad && t < b, s);
  const width = r - l + 1,
    height = b - t + 1,
    advance = ctx.measureText(s).width,
    left = l - 80,
    top = 240 - t;
  const canvas = createCanvas(width + pad * 2, height + pad * 2);
  canvas.getContext("2d").drawImage(ctx.canvas, pad - l, pad - t);
  const mask = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  const outside = distance(mask, canvas.width, canvas.height, false);
  const inside = distance(mask, canvas.width, canvas.height, true);
  const sdf = Buffer.alloc(inside.length);
  for (let i = 0; i < sdf.length; i++)
    sdf[i] = Math.max(0, Math.min(255, 128 + ((outside[i] - inside[i]) * 127) / pad));
  return { width, height, advance, left, top, sdf };
}
export function makeFonts(
  dir: string,
  stage: string,
  fonts: string[],
  strings: string[],
  label: string
) {
  const chars = [
    ...new Set([
      label,
      ...Array.from({ length: 27 }, (_, i) => String.fromCharCode(1488 + i)),
      "״",
      "׳",
      "־",
      ...strings.flatMap((s) => s.match(/[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]+/gu) ?? []),
    ]),
  ];
  const codes = new Map(chars.map((s, i) => [s, s.length === 1 ? s.charCodeAt(0) : 0xe100 + i]));
  writeFileSync(stage + "codes.json", JSON.stringify(Object.fromEntries(codes)));
  for (const file of fonts) {
    const raw = readFileSync(dir + file),
      assets = [...load(raw).assets()];
    const font = assets.find((a) => a.type === "MonoBehaviour")!,
      tex = assets.find((a) => a.type === "Texture2D")!;
    const ft = font.reader.readTypeTree(),
      tt = tex.reader.readTypeTree();
    const src = readBundle(raw).files.find((f) => f.path.endsWith(".resS"))!.data;
    const n = 4096,
      atlas = Buffer.alloc(n * n);
    assert.equal(src.length, 2048 ** 2);
    for (let j = 0; j < 2048; j++) atlas.set(src.subarray(j * 2048, (j + 1) * 2048), j * n);
    pad = Number(ft.m_AtlasPadding);
    const weight = ft.m_Name === "HauntedislandMessy" ? 200 : 500;
    const factor =
      Number((ft.m_FaceInfo as { m_MeanLine: number }).m_MeanLine) / render("ח", weight).height;
    let startX = 2048,
      x = startX,
      y = 0,
      row = 0,
      index = 50000;
    for (const [s, code] of codes) {
      const g = render(s, weight),
        w = g.width + 2 * pad,
        h = g.height + 2 * pad;
      if (x + w > n) {
        x = startX;
        y += row + 1;
        row = 0;
      }
      if (startX && y + h > 2048) {
        startX = x = 0;
        y = 2048;
        row = 0;
      }
      assert(y + h <= n);
      for (let j = 0; j < h; j++)
        atlas.set(g.sdf.subarray(j * w, (j + 1) * w), (y + h - 1 - j) * n + x);
      const glyph = {
        m_Index: index,
        m_Metrics: {
          m_Width: g.width,
          m_Height: g.height,
          m_HorizontalBearingX: g.left,
          m_HorizontalBearingY: g.top,
          m_HorizontalAdvance: g.advance,
        },
        m_GlyphRect: { m_X: x + pad, m_Y: y + pad, m_Width: g.width, m_Height: g.height },
        m_Scale: factor,
        m_AtlasIndex: 0,
        m_ClassDefinitionType: 0,
      };
      (ft.m_GlyphTable as object[]).push(glyph);
      (ft.m_CharacterTable as object[]).push({
        m_ElementType: 1,
        m_Unicode: code,
        m_GlyphIndex: index++,
        m_Scale: 1,
      });
      row = Math.max(h, row);
      x += w + 1;
    }
    ft.m_AtlasWidth = ft.m_AtlasHeight = tt.m_Width = tt.m_Height = n;
    tt.m_CompleteImageSize = n * n;
    (tt.m_StreamData as { size: number }).size = n * n;
    if (file.startsWith("d68fb")) {
      const alphabet = new Set<string>(" ()");
      for (const str of strings)
        if (/^\w+: /.test(str)) {
          for (const [piece] of str.replace(/^\w+: /, "").matchAll(/<[^>]*>|[א-ת]\p{M}+|./gu)) {
            if (piece.startsWith("<") && piece.endsWith(">")) continue;
            alphabet.add(codes.has(piece) ? String.fromCharCode(codes.get(piece)!) : piece);
          }
        }
      dialogueGlyphs(ft, alphabet);
      for (const str of strings)
        if (/^\w+: /.test(str))
          layout("_yarn/preflight", str, (piece) =>
            codes.has(piece) ? String.fromCharCode(codes.get(piece)!) : piece
          );
    }
    const out = rewriteBundle(
      raw,
      new Map([
        [font.pathId, serialize(font.reader, ft)],
        [tex.pathId, serialize(tex.reader, tt)],
      ]),
      atlas
    );
    assert.deepEqual(Buffer.from(readBundle(out).files[1].data), atlas);
    writeFileSync(stage + file, out);
    console.log(ft.m_Name, codes.size, factor);
  }
  return (s: string) =>
    s === label
      ? String.fromCharCode(codes.get(label)!)
      : s.replace(/[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]+/gu, (v) =>
          String.fromCharCode(codes.get(v)!)
        );
}
