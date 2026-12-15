import fs from "node:fs";
import { type Canvas, createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";

const [dir, out] = process.argv.slice(2);
const read = (name: string) => fs.readFileSync(dir + "/" + name, "utf8");
const map: Record<string, number> = JSON.parse(read("coverage.json"));
const rows = read("glyphs.tsv")
  .split("\n")
  .map((x) => x.split("\t").map(Number));
const glyphs = new Map(rows.map((row) => [row[0], row]));
const draw = (ctx: SKRSContext2D, id: number, x: number, y: number) => {
  const [, sx, sy, w, h, dx, dy, advance] = glyphs.get(id)!;
  ctx.drawImage(mask, sx, sy, w, h, x + dx, y - dy, w, h);
  return advance;
};
let mask: Canvas;
(async () => {
  const image = await loadImage(dir + "/atlas.png");
  mask = createCanvas(image.width, image.height);
  const source = mask.getContext("2d");
  source.drawImage(image, 0, 0);
  const data = source.getImageData(0, 0, image.width, image.height);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = data.data[i + 1] = data.data[i + 2] = 28;
    data.data[i + 3] = data.data[i + 3] >= 128 ? 255 : 0;
  }
  source.putImageData(data, 0, 0);
  const sheet = createCanvas(16 * 68, Math.ceil(rows.length / 16) * 73);
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  rows.forEach(([id, sx, sy, w, h], i) => {
    const x = (i % 16) * 68,
      y = Math.floor(i / 16) * 73;
    ctx.fillStyle = "#c4d9eb";
    for (const guide of [17, 40]) ctx.fillRect(x, y + guide, 67, 1);
    draw(ctx, id, x + 18, y + 40);
    ctx.fillStyle = "#465571";
    ctx.font = "10px monospace";
    ctx.fillText("U+" + id.toString(16).toUpperCase() + " " + w + "x" + h, x + 1, y + 66, 66);
  });
  fs.writeFileSync(out + "/final-glyphs.png", sheet.toBuffer("image/png"));
  const comp = createCanvas(940, 340),
    c = comp.getContext("2d");
  c.fillStyle = "white";
  c.fillRect(0, 0, 940, 340);
  c.font = "18px sans-serif";
  c.fillStyle = "#203856";
  c.fillText("Helvetica reference", 170, 32);
  c.fillText("Assistant atlas  •  44 px", 565, 32);
  ["Regular", "Bold", "Italic", "Bold italic"].forEach((style, i) => {
    const y = 95 + i * 72;
    c.fillStyle = "#c4d9eb";
    c.fillRect(155, y, 750, 1);
    c.fillStyle = "#203856";
    c.font = "17px sans-serif";
    c.fillText(style, 18, y - 8);
    c.fillStyle = "#1c1c1c";
    c.font = (i >= 2 ? "italic " : "") + (i % 2 ? "bold " : "") + "44px Helvetica";
    c.fillText("Keep going", 170, y);
    c.save();
    c.translate(570, y);
    if (i >= 2) c.transform(1, 0, -0.17, 1, 0, 0);
    let x = 0;
    for (const g of ["ךְ", "י", "שִׁ", "מְ", "הַ", "לְ"]) {
      if (i % 2) draw(c, map[g], x + 1, 0);
      x += draw(c, map[g], x, 0);
    }
    c.restore();
  });
  fs.writeFileSync(out + "/font-comparison.png", comp.toBuffer("image/png"));
})();
