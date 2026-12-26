import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// SCUMM v8 room offsets are little-endian, chunk lengths are big-endian.
async function images(root: string) {
  const result = new Map<string, string>();
  for (const disk of [1, 2]) {
    const bytes = await readFile(join(root, `COMI.LA${disk}`));
    if (bytes.toString("ascii", 0, 4) !== "LECF") throw new Error("Unsupported archive");
    for (let i = 0; i < bytes[16]; i++) {
      const room = bytes[17 + 5 * i];
      const offset = bytes.readUInt32LE(18 + 5 * i);
      let object = 0;
      function visit(start: number, limit: number) {
        for (let pos = start; pos + 8 <= limit; ) {
          const tag = bytes.toString("ascii", pos, pos + 4);
          const length = bytes.readUInt32BE(pos + 4);
          if (length < 8 || pos + length > limit) throw new Error(`Bad ${tag} in room ${room}`);
          if (["LFLF", "ROOM", "RMIM", "IM00"].includes(tag)) visit(pos + 8, pos + length);
          if (["OBIM", "IMAG", "SMAP", "BOMP", "COST", "AKOS"].includes(tag)) {
            const name =
              tag === "OBIM" ? bytes.toString("ascii", pos + 16, pos + 48).split("\0")[0] : "";
            const key = `${disk}/${room}/${tag}/${name || object++}`;
            result.set(
              key,
              createHash("sha256")
                .update(bytes.subarray(pos, pos + length))
                .digest("hex")
            );
          }
          pos += length;
        }
      }
      visit(offset, offset + bytes.readUInt32BE(offset + 4));
    }
  }
  return result;
}

const [english, hebrew] = await Promise.all(process.argv.slice(2, 4).map(images));
for (const [key, hash] of hebrew) if (english.get(key) !== hash) console.log(key);
