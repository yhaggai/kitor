import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { readCatalog } from "./catalogRows";
import { digits, openFont, shape, stage } from "./fonts";
import { writeSprite } from "./board";

// Steam 20382796 resources.assets.resS, 2048² DXT5 textures. All eleven
// sprites are transparent lettering quads, with unrelated art in the atlas.
const map = 10337968,
  chart = 108008896,
  labels1 = 153111376,
  labels2 = 101527808;
type Sprite = [
  atlas: number,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  breaks?: number[],
];
const sprites: Sprite[] = [
  [labels1, "6818", 1199, 495, 460, 400, [1]],
  [labels1, "6819", 1334, 239, 591, 235, [2]],
  [labels2, "6820", 103, 40, 590, 280, [1]],
  [labels1, "6821", 79, 116, 698, 280, [1]],
  [labels1, "6822", 771, 96, 485, 340, [1, 2, 4]],
  [labels1, "6823", 1392, 7, 560, 220],
  [map, "6621", 1840, 1073, 196, 45],
  [map, "6624", 189, 22, 189, 41],
  [map, "6605", 1609, 1451, 327, 29],
  [map, "6610", 2, 49, 120, 164],
  [chart, "static-57", 1695, 1241, 291, 291],
];

export function localizeResources(data: Buffer): Buffer {
  assert.equal(data.length, 157305680);
  const result = Buffer.from(data);
  const rows = new Map(readCatalog().map((r) => [r.key, r.hebrew]));
  const font = openFont(readFileSync(join(stage, "10499.ttf")));
  const clusters: Record<string, string> = JSON.parse(
    readFileSync(join(stage, "clusters.json"), "utf8")
  );
  for (const [offset, id, x, y, w, h, breaks = []] of sprites) {
    const label = rows.get(id);
    assert(label && /^[א-ת\u05b0-\u05c7״׳ ]+$/.test(label), "Expected Hebrew sprite " + id);
    const ctx = createCanvas(w, h).getContext("2d");
    const wheel = offset === chart,
      onMap = offset === map,
      vertical = id === "6610";
    ctx.fillStyle = onMap ? "#603c27" : wheel ? "#ffcf58" : "#bd985e";
    ctx.strokeStyle = "#371e14";
    ctx.lineJoin = "round";
    const words = label.split(" ");
    const cuts = [0, ...breaks.filter((n) => n < words.length), words.length];
    for (let line = 0; line < cuts.length - 1; line++) {
      const text = words.slice(cuts[line], cuts[line + 1]).join(" ");
      const visual = [...text.replace(digits, (c) => clusters[c])]
        .map((c) => clusters[c] ?? c)
        .reverse()
        .join("");
      const run = shape(font, visual);
      let top = -Infinity,
        bottom = Infinity,
        advance = 0;
      for (const g of run) {
        const box = font.glyphExtents(g.id);
        if (box?.width) {
          top = Math.max(top, g.yOffset + box.yBearing);
          bottom = Math.min(bottom, g.yOffset + box.yBearing + box.height);
        }
        advance += g.xAdvance;
      }
      const band = h / (cuts.length - 1);
      const width = wheel ? 306 : vertical ? 153 : w - 34;
      const height = wheel ? 29 : vertical ? 33 : onMap ? h - 8 : id === "6818" ? 101 : band - 18;
      const scale = Math.min(width / advance, height / (top - bottom), 120 / font.face.upem);
      assert(scale * font.face.upem >= 16, "Sprite too small: " + id);
      const lineY = id === "6818" ? (line === 0 ? 58 : 344) : band * (line + 0.5);
      // Set individual cluster tangents on the two wheel arcs. The island
      // name follows its sloping coastline. Marks stay attached to each glyph.
      for (const angle of wheel ? [0, Math.PI] : [0]) {
        ctx.save();
        ctx.translate(w / 2, lineY);
        if (vertical) ctx.rotate(-0.99);
        if (wheel) ctx.rotate(angle - 0.4);
        let pen = -advance / 2;
        for (const glyph of run) {
          ctx.save();
          const cx = (pen + glyph.xAdvance / 2) * scale;
          if (wheel) {
            ctx.rotate(cx / 123);
            ctx.translate(0, -123);
          } else ctx.translate(cx, 0);
          ctx.scale(scale, -scale);
          ctx.translate(glyph.xOffset - glyph.xAdvance / 2, glyph.yOffset - (top + bottom) / 2);
          const outline = new Path2D(font.glyphToPath(glyph.id));
          if (!onMap) {
            ctx.lineWidth = wheel ? 1.8 / scale : font.face.upem * 0.034;
            ctx.stroke(outline);
          }
          ctx.fill(outline);
          ctx.restore();
          pen += glyph.xAdvance;
        }
        ctx.restore();
      }
    }
    const end = offset + 2048 * 2048;
    const ink = onMap ? 0x61e5 : wheel ? 0xfe6b : 0xbccb;
    writeSprite(
      data.subarray(offset, end),
      result.subarray(offset, end),
      x,
      y,
      w,
      h,
      ctx.getImageData(0, 0, w, h).data,
      255,
      ink,
      onMap ? ink : 0x38e2
    );
  }
  return result;
}
