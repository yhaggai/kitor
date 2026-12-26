import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { decode } from "./rooms";

const [root, output] = process.argv.slice(2);
await mkdir(output, { recursive: true });
const bytes = await readFile(join(root, "COMI.LA2"));
for (let i = 0; i < bytes[16]; i++) {
  const room = bytes[17 + 5 * i];
  if (![3, 61, 67].includes(room)) continue;
  const start = bytes.readUInt32LE(18 + i * 5);
  const end = start + bytes.readUInt32BE(start + 4);
  const palette = bytes.indexOf("APAL", start) + 8;
  for (
    let obj = bytes.indexOf("OBIM", start);
    obj > 0 && obj < end;
    obj = bytes.indexOf("OBIM", obj + 4)
  ) {
    const name = bytes.toString("ascii", obj + 16, obj + 48).split("\0")[0];
    if (
      !/^(.*-icon-object|hotelbar-neon|cemetery-(stan-sign|open-sign|stans-crypt-door))$/.test(name)
    )
      continue;
    const limit = obj + bytes.readUInt32BE(obj + 4);
    const table = bytes.indexOf("IMAG", obj) + 16;
    if (table >= limit) continue;
    const width = bytes.readUInt32LE(obj + 72),
      height = bytes.readUInt32LE(obj + 76);
    for (let frame = 0; frame < (bytes.readUInt32BE(table + 4) - 8) / 4; frame++) {
      const pos = table + bytes.readUInt32LE(table + 8 + frame * 4);
      const type = bytes.toString("ascii", pos, pos + 4);
      const canvas = createCanvas(width, height);
      const context = canvas.getContext("2d");
      const image = context.createImageData(width, height);
      if (type === "BOMP") {
        let next = pos + 16;
        for (let y = 0; y < height; y++) {
          const rowEnd = next + 2 + bytes.readUInt16LE(next);
          next += 2;
          let x = 0;
          while (next < rowEnd && x < width) {
            const code = bytes[next++];
            const count = (code >> 1) + 1;
            const fixed = code & 1 ? bytes[next++] : -1;
            for (let j = 0; j < count; j++) {
              const color = fixed < 0 ? bytes[next++] : fixed;
              const index = (y * width + x++) * 4;
              if (color === 255) continue;
              image.data.set(bytes.subarray(palette + color * 3, palette + color * 3 + 3), index);
              image.data[index + 3] = 255;
            }
          }
          next = rowEnd;
        }
      } else if (type === "SMAP") {
        const pixels = decode(bytes, start, width, height, pos);
        for (let p = 0; p < width * height; p++) {
          image.data.set(pixels.subarray(p * 3, p * 3 + 3), p * 4);
          image.data[p * 4 + 3] = 255;
        }
      } else continue;
      context.putImageData(image, 0, 0);
      await writeFile(
        join(
          output,
          `${String(room).padStart(4, "0")}_${name}_${String(frame).padStart(4, "0")}.png`
        ),
        canvas.toBuffer("image/png")
      );
    }
  }
}
