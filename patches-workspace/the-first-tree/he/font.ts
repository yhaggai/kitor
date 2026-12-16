import assert from "node:assert/strict";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
export type Face = "regular" | "bold" | "italic";
for (const weight of [400, 700])
  for (const lang of ["hebrew", "latin"]) {
    const path =
      "node_modules/@fontsource/heebo/files/heebo-" + lang + "-" + weight + "-normal.woff";
    assert(GlobalFonts.registerFromPath(path, "Tree" + lang + weight), path);
  }
export function surface(w: number, h: number, size = 60, face: Face = "regular") {
  const canvas = createCanvas(w, h),
    ctx = canvas.getContext("2d");
  const weight = face === "bold" ? 700 : 400;
  ctx.font = weight + " " + size + "px Treehebrew" + weight + ", Treelatin" + weight;
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  function draw(text: string, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    if (face === "italic") ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillText("\u202b" + text + "\u202c", 0, 0);
    ctx.restore();
  }
  return { canvas, ctx, draw };
}
