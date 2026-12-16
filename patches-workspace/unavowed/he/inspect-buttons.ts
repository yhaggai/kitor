import assert from "node:assert/strict";
import fs from "node:fs";
import { homedir } from "node:os";
import sharp from "sharp";

const src =
  process.env.UNAV_ARCHIVE ??
  homedir() +
    "/Library/Application Support/Steam/steamapps/common/Unavowed/Unavowed.app/Contents/Resources/ac2game.dat";
const fd = fs.openSync(src, "r");
const rows: {
  sprite: number;
  width: number;
  height: number;
  offset: number;
  depth: number;
  format: number;
  compression: number;
}[] = JSON.parse(fs.readFileSync("button-artwork.json", "utf8"));
for (const { sprite, width, height, offset, depth, format, compression } of rows) {
  if (format !== 0 || depth !== 4 || compression !== 1) continue;
  const start = 86361361 + offset;
  const header = Buffer.alloc(12);
  assert.equal(fs.readSync(fd, header, 0, 12, start), 12);
  const size = header.readUInt32LE(8);
  assert(size <= width * height * 5);
  const b = Buffer.alloc(size);
  assert.equal(fs.readSync(fd, b, 0, size, start + 12), size);
  const pixels = Buffer.alloc(width * height * 4);
  let p = 0,
    d = 0;
  while (p < size) {
    const code = b.readInt8(p++);
    const repeat = code < 0 && code !== -128;
    const count = code === -128 ? 1 : 1 + Math.abs(code);
    for (let i = 0; i < count; i++) {
      assert(d < pixels.length && p + 4 <= size, String(sprite));
      pixels[d++] = b[p + 2];
      pixels[d++] = b[p + 1];
      pixels[d++] = b[p];
      pixels[d++] = b[p + 3];
      if (!repeat) p += 4;
    }
    if (repeat) p += 4;
  }
  assert.equal(d, pixels.length);
  if (process.argv.slice(2).includes(String(sprite))) {
    console.log(sprite, [...new Set(pixels.filter((_, i) => i % 4 === 3))].slice(0, 7));
    await sharp(pixels, { raw: { width, height, channels: 4 } })
      .png()
      .toFile("/private/tmp/unav-sprite-" + sprite + ".png");
  }
}
fs.closeSync(fd);
