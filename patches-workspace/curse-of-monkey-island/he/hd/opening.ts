import { readFile, writeFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

// Expand AdventureBrew's compressed Smush objects for FFmpeg's SAN decoder.
function expand(data: Buffer): Buffer {
  const chunks: Buffer[] = [];
  for (let offset = 0; offset < data.length; ) {
    const tag = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32BE(offset + 4);
    const end = offset + 8 + size;
    if (end > data.length) throw new Error("Truncated SAN chunk");
    let body = data.subarray(offset + 8, end);
    if (tag === "ANIM" || tag === "FRME") body = expand(body);
    if (tag === "ZFOB") {
      const length = body.readUInt32BE(0);
      body = inflateSync(body.subarray(4), { maxOutputLength: 4_000_000 });
      if (body.length !== length) throw new Error("Invalid compressed frame");
    }
    const header = Buffer.alloc(8);
    header.write(tag === "ZFOB" ? "FOBJ" : tag);
    header.writeUInt32BE(body.length, 4);
    chunks.push(header, body);
    if (body.length % 2) chunks.push(Buffer.alloc(1));
    offset = end + (size % 2);
  }
  return Buffer.concat(chunks);
}

const [input, output] = process.argv.slice(2);
await writeFile(output, expand(await readFile(input)), { flag: "wx" });
