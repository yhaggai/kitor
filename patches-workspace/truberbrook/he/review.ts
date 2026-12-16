import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import { visual } from "./extend.ts";
import { clusters } from "./glyph.ts";
import { objects } from "./unity.ts";

const path = process.argv[2] + "/TruberHE.app/Contents/Resources/Data/sharedassets0.assets";
const list = objects(readFileSync(path));
const font = list.find((e) => e.id === 40)!.data;
const texture = list.find((e) => e.id === 19)!.data;
const pixels = readFileSync(path + ".resS").subarray(texture.readUInt32LE(120));
const chars = new Map<number, number>();
for (let i = 0; i < font.readInt32LE(200); i++)
  chars.set(font.readInt32LE(204 + i * 36), 204 + i * 36);
function draw(ctx: SKRSContext2D, code: number, x: number, y: number, scale: number) {
  const p = chars.get(code);
  if (!p) throw Error(String(code));
  const read = (j: number) => font.readFloatLE(p + 4 * j);
  const u = read(1),
    v = read(2),
    w = Math.ceil(read(3)),
    h = Math.ceil(read(4)),
    left = read(5),
    top = read(6),
    advance = read(7);
  if (code !== 32) {
    const stamp = createCanvas(w + 4, h + 4),
      g = stamp.getContext("2d");
    const a = g.createImageData(w + 4, h + 4);
    for (let j = -2; j < h + 2; j++)
      for (let k = -2; k < w + 2; k++) {
        const raw = pixels[(4095 - v - j) * 2048 + u + k]!;
        a.data[((j + 2) * (w + 4) + k + 2) * 4 + 3] = (raw - 127.5) * 12 + 127;
      }
    g.putImageData(a, 0, 0);
    ctx.drawImage(
      stamp,
      x + (left - 2) * scale,
      y - (top + 2) * scale,
      (w + 4) * scale,
      (h + 4) * scale
    );
  }
  return { w, h, left, top, advance };
}
mkdirSync("audit", { recursive: true });
const bounds = [];
for (let start = 0; start < clusters.length; start += 70) {
  const page = createCanvas(1200, 980),
    ctx = page.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1200, 980);
  for (let i = start; i < Math.min(clusters.length, start + 70); i++) {
    const x = (i % 10) * 120,
      y = Math.floor((i - start) / 10) * 140;
    ctx.fillStyle = "#9cd3d9";
    for (const offset of [0, 65]) ctx.fillRect(x, y + 85 - offset * 0.78, 119, 1);
    const metrics = draw(ctx, 0xe000 + i, x + 25, y + 85, 0.78);
    const codes = Array.from(clusters[i]!, (s) =>
      s.codePointAt(0)!.toString(16).toUpperCase()
    ).join(" ");
    bounds.push({ codes, slot: 0xe000 + i, ...metrics });
    ctx.fillStyle = "#37445c";
    ctx.font = "12px monospace";
    ctx.fillText(codes, x + 4, y + 130);
  }
  writeFileSync("audit/sheet-" + start + ".png", page.toBuffer("image/png"));
}
writeFileSync("audit/bounds.json", JSON.stringify(bounds, null, 2));
const page = createCanvas(1100, 240),
  ctx = page.getContext("2d");
ctx.fillStyle = "#f8f8f5";
ctx.fillRect(0, 0, 1100, 240);
ctx.fillStyle = "#244565";
ctx.font = "bold 19px sans-serif";
ctx.fillText("Alegreya Sans Bold  /  English", 40, 42);
ctx.fillText("Noto Sans Hebrew  /  Hebrew", 585, 42);
const ui = JSON.parse(readFileSync("ui.json", "utf8"));
for (const [i, key] of ["Apply", "Almost invisible", "Chapter 4"].entries()) {
  const y = 97 + i * 59;
  ctx.fillStyle = "#b2ced1";
  ctx.fillRect(35, y, 1030, 1);
  for (const [column, line] of [key, visual(ui[key])].entries()) {
    let x = 40 + column * 545;
    for (const c of line) x += draw(ctx, c.charCodeAt(0), x, y, 0.36).advance * 0.36;
  }
}
writeFileSync("audit/comparison.png", page.toBuffer("image/png"));
