import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// SCUMM v8 vertical zigzag and horizontal major/minor palette strips.
export function decode(
  bytes: Buffer,
  start: number,
  width: number,
  height: number,
  map = bytes.indexOf("SMAP", start)
) {
  const palette = bytes.indexOf("APAL", start) + 8;
  const offsets = bytes.indexOf("OFFS", map);
  const pixels = Buffer.alloc(width * height * 3);
  for (let x = 0; x < width; x += 8) {
    let pos = offsets + bytes.readUInt32LE(offsets + 8 + x / 2);
    const codec = bytes[pos++];
    const vertical = (codec >= 14 && codec <= 18) || (codec >= 34 && codec <= 38);
    const zigzag = vertical || (codec >= 24 && codec <= 28) || (codec >= 44 && codec <= 48);
    const newer = codec >= 124 && codec <= 128;
    if (!zigzag && !newer && !(codec >= 104 && codec <= 118) && codec !== 1 && codec !== 149) {
      throw new Error(`Unsupported strip ${codec}`);
    }
    let color = bytes[pos++],
      bit = 0,
      repeat = 0,
      step = -1;
    const read = (count: number) => {
      const value = (bytes.readUInt16LE(pos + (bit >> 3)) >> (bit & 7)) & ((1 << count) - 1);
      bit += count;
      return value;
    };
    for (let i = 0; i < height * 8; i++) {
      const col = vertical ? Math.floor(i / height) : i % 8;
      const row = vertical ? i % height : Math.floor(i / 8);
      if ((codec === 1 || codec === 149) && i > 0) color = bytes[pos++];
      const index = palette + 3 * (color & 255);
      pixels.set(bytes.subarray(index, index + 3), (row * width + x + col) * 3);
      if (codec === 1 || codec === 149) continue;
      if (repeat) {
        repeat--;
        continue;
      }
      if (!read(1)) continue;
      if (!read(1)) {
        color = read(codec % 10);
        step = -1;
        continue;
      }
      if (zigzag) {
        if (read(1)) step = -step;
        color += step;
      } else {
        const delta = read(3) - 4;
        if (newer) color += delta < 0 ? delta : delta + 1;
        else if (delta) color += delta;
        else repeat = read(8) - 1;
      }
    }
  }
  return pixels;
}

if (import.meta.main) {
  const [root, output] = process.argv.slice(2);
  await mkdir(output, { recursive: true });
  for (const disk of [1, 2]) {
    const bytes = await readFile(join(root, `COMI.LA${disk}`));
    for (let i = 0; i < bytes[16]; i++) {
      const room = bytes[17 + 5 * i];
      const start = bytes.readUInt32LE(18 + 5 * i);
      const width = bytes.readUInt32LE(start + 28);
      const height = bytes.readUInt32LE(start + 32);
      if (width !== 640 || height !== 480) continue;
      const pixels = decode(bytes, start, width, height);
      await writeFile(join(output, `${room}.rgb`), pixels);
    }
  }
}
