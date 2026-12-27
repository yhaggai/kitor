import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode_bc1, decode_bc3, unpack_unity_crunch } from "texture2ddecoder-wasm";

type Entry = {
  file: string;
  id: number;
  name: string;
  width: number;
  height: number;
  format: number;
  sha256?: string;
  candidate: boolean;
};
const [, , source, out] = process.argv;
mkdirSync(out, { recursive: true });
const inventory: Entry[] = JSON.parse(readFileSync(join(source, "inventory.json"), "utf8"));
const unique = new Map<string, Entry>();
for (const item of inventory)
  if (item.candidate && item.sha256 && !unique.has(item.sha256)) unique.set(item.sha256, item);
const records = [...unique.values()];
const selected = new Set(process.argv.slice(4).map(Number));
const sheet = createCanvas(6 * 180, 6 * 164);
const ctx = sheet.getContext("2d");
for (const [i, item] of records.entries()) {
  if (selected.size && !selected.has(i)) continue;
  const { width: w, height: h, format: f, name, file, id } = item;
  const bytes = readFileSync(join(source, file + "-" + id + ".pixels"));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
  const blocks = f === 28 || f === 29 ? await unpack_unity_crunch(bytes) : bytes;
  assert(blocks, name);
  const pixels = new Uint8ClampedArray(w * h * 4);
  if (f === 10 || f === 12 || f === 28 || f === 29) {
    const raw = await (f === 10 || f === 28 ? decode_bc1 : decode_bc3)(blocks, w, h);
    assert(raw && raw.length === pixels.length, name);
    for (let j = 0; j < pixels.length; j += 4) {
      pixels[j] = raw[j + 2];
      pixels[j + 1] = raw[j + 1];
      pixels[j + 2] = raw[j];
      pixels[j + 3] = raw[j + 3];
    }
  } else if (f === 4) pixels.set(bytes.subarray(0, pixels.length));
  else if (f === 3) {
    for (let p = 0; p < w * h; p++) {
      pixels[p * 4] = bytes[p * 3];
      pixels[p * 4 + 1] = bytes[p * 3 + 1];
      pixels[p * 4 + 2] = bytes[p * 3 + 2];
      pixels[p * 4 + 3] = 255;
    }
  } else throw Error(name + " format " + f);
  const image = createCanvas(w, h);
  image.getContext("2d").putImageData(new ImageData(pixels, w, h), 0, 0);
  if (selected.size) {
    const upright = createCanvas(w, h),
      view = upright.getContext("2d");
    view.translate(0, h);
    view.scale(1, -1);
    view.drawImage(image, 0, 0);
    writeFileSync(join(out, name + ".png"), upright.toBuffer("image/png"));
    continue;
  }
  const x = (i % 6) * 180,
    y = Math.floor((i % 36) / 6) * 164;
  if (i % 36 === 0) {
    ctx.fillStyle = "#313131";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
  }
  const scale = Math.min(176 / w, 142 / h);
  ctx.save();
  ctx.translate(x + 88, y + 72);
  ctx.scale(scale, -scale);
  ctx.drawImage(image, -w / 2, -h / 2);
  ctx.restore();
  ctx.fillStyle = "white";
  ctx.font = "12px sans-serif";
  ctx.fillText(i + " " + name, x + 2, y + 157, 174);
  if (i % 36 === 35 || i === records.length - 1)
    writeFileSync(
      join(out, "sheet-" + Math.floor(i / 36) + ".jpg"),
      sheet.toBuffer("image/jpeg", 88)
    );
}
writeFileSync(join(out, "review.json"), JSON.stringify(records, null, 2));
console.log(records.length, "unique streamed textures");
