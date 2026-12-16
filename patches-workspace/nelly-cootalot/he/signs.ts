import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { readCatalog } from "./catalogRows";
import { digits, openFont, shape, stage } from "./fonts";
import { writeSprite } from "./board";

type Draw = (
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  angle?: number,
  stroke?: number
) => void;
const color565 = (c: number) => ((c >> 8) & 0xf800) | ((c >> 5) & 0x7e0) | ((c >> 3) & 31);
const rgb = (c: number) => "#" + c.toString(16).padStart(6, "0");

// Coordinates are from the original transparent English Sprite rectangles,
// not the containing texture's visible background. Each atlas is 2048² BC3.
export function localizeSigns(data: Buffer, id: number): Buffer {
  assert.equal(data.length, 2048 * 2048);
  const result = Buffer.from(data);
  const rows = new Map(readCatalog().map((r) => [r.key, r.hebrew]));
  const label = (key: string | number) => {
    const value = rows.get(String(key));
    assert(value, "Missing sign " + key);
    return value;
  };
  const font = openFont(readFileSync(join(stage, "10499.ttf")));
  const clusters: Record<string, string> = JSON.parse(
    readFileSync(join(stage, "clusters.json"), "utf8")
  );

  function sign(
    sx: number,
    sy: number,
    w: number,
    h: number,
    ink: number,
    outline: number,
    render?: (draw: Draw) => void
  ) {
    const ctx = createCanvas(w, h).getContext("2d");
    ctx.lineJoin = "round";
    ctx.strokeStyle = rgb(outline);
    ctx.fillStyle = rgb(ink);
    const draw: Draw = (text, x, y, width, height, angle = 0, stroke = 0) => {
      // Labels are single Hebrew runs, except for the separate odds column.
      const run = shape(font, text);
      let left = Infinity,
        right = -Infinity,
        top = -Infinity,
        bottom = Infinity,
        advance = 0;
      for (const g of run) {
        const ext = font.glyphExtents(g.id);
        if (ext?.width) {
          left = Math.min(left, advance + g.xOffset + ext.xBearing);
          right = Math.max(right, advance + g.xOffset + ext.xBearing + ext.width);
          top = Math.max(top, g.yOffset + ext.yBearing);
          bottom = Math.min(bottom, g.yOffset + ext.yBearing + ext.height);
        }
        advance += g.xAdvance;
      }
      const scale = Math.min(height / (top - bottom), width / (right - left));
      assert(Number.isFinite(scale) && scale * font.face.upem >= 12, "Sign too small: " + text);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, -scale);
      ctx.translate(-(left + right) / 2, -(top + bottom) / 2);
      ctx.lineWidth = stroke / scale;
      for (const g of run) {
        ctx.save();
        ctx.translate(g.xOffset, g.yOffset);
        const path = new Path2D(font.glyphToPath(g.id));
        if (stroke) ctx.stroke(path);
        ctx.fill(path);
        ctx.restore();
        ctx.translate(g.xAdvance, g.yAdvance);
      }
      ctx.restore();
    };
    const hebrew: Draw = (text, ...args) => {
      assert(/^[א-ת\u05b0-\u05c7״׳ ]+$/.test(text), text);
      const visual = [...text.replace(digits, (s) => clusters[s])]
        .map((s) => clusters[s] ?? s)
        .reverse()
        .join("");
      draw(visual, ...args);
    };
    if (id === 4) {
      // Match the sloping grid, struck-through first racer and original odds.
      ctx.save();
      ctx.translate(103, 18);
      ctx.rotate(0.222);
      hebrew(label("static-53"), 0, 0, 87, 17);
      const racers = [6709, 6744, 6733, 6719, 6702];
      const odds = ["1-1", "1-1", "2-1", "2-1", "50-1"];
      for (const [i, key] of racers.entries()) {
        const name = label(key).split(" ").at(-1)!;
        const short = name.match(digits)!.slice(0, 3).join("");
        hebrew(short, -27, 30 + 29 * i, 43, 18);
        draw(odds[i], 26, 30 + 29 * i, 42, 15);
      }
      ctx.lineWidth = 2.3;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        ctx.moveTo(-55, 16 + 29 * i);
        ctx.lineTo(55, 16 + 29 * i);
      }
      ctx.moveTo(1, 16);
      ctx.lineTo(1, 161);
      ctx.moveTo(-55, 18);
      ctx.lineTo(51, 39);
      ctx.moveTo(-54, 40);
      ctx.lineTo(52, 19);
      ctx.stroke();
      ctx.restore();
    } else {
      assert(render);
      render(hebrew);
    }
    const pixels = ctx.getImageData(0, 0, w, h).data;
    writeSprite(
      data,
      result,
      sx,
      sy,
      w,
      h,
      pixels,
      id === 4 ? 186 : 255,
      color565(ink),
      color565(outline)
    );
  }

  switch (id) {
    case 4:
      sign(1086, 270, 167, 200, 0x808a8c, 0x808a8c);
      break;
    case 24:
      sign(2, 1127, 1490, 186, 0xb5c6de, 0xb5c6de, (draw) => {
        const centers = [156, 647, 1055, 1395];
        const widths = [289, 206, 161, 166];
        for (const [i, key] of [6389, 6391, 6394, 6396].entries()) {
          const words = label(key).split(" ");
          assert.equal(words.length, 2);
          const angle = [0, -0.11, 0, 0.15][i];
          draw(
            words[0],
            centers[i],
            i === 3 ? 85 : i === 0 ? 41 : 50,
            widths[i],
            i === 0 ? 61 : 47,
            angle
          );
          draw(
            words[1],
            centers[i],
            i === 3 ? 139 : i === 0 ? 120 : 111,
            widths[i],
            i === 0 ? 62 : 47,
            angle
          );
        }
      });
      break;
    case 26:
      sign(1225, 203, 488, 97, 0xa64d21, 0x291808, (draw) =>
        draw(label(6620), 244, 48, 430, 69, -0.06, 4)
      );
      break;
    case 38:
      sign(1084, 413, 680, 255, 0xe4502c, 0x521408, (draw) =>
        draw(label(6668), 340, 126, 550, 146, 0.19, 6)
      );
      sign(795, 383, 285, 285, 0x84db7b, 0x314121, (draw) => {
        // Keep WIN on both extremes and LOSE on the two inner positions.
        draw(label("static-54"), 25, 97, 64, 23, -1.18, 2);
        draw(label("static-55"), 85, 37, 94, 26, -0.55, 2);
        draw(label("static-55"), 181, 28, 85, 25, 0.32, 2);
        draw(label("static-54"), 250, 75, 77, 22, 0.96, 2);
        draw(label("static-56"), 142, 207, 252, 29, -0.08, 2);
        draw(label(6522), 142, 248, 227, 39, -0.08, 2);
      });
      break;
    default:
      throw new Error("Unknown sign atlas " + id);
  }
  return result;
}
