import { readFileSync, writeFileSync } from "node:fs";
import { names } from "./art-names.ts";

const blocks: Buffer[] = [];
for (const key of names) {
  const png = readFileSync("dist/art/out/" + key + ".png");
  if (png.readUInt32BE() !== 0x89504e47) throw Error(key);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(png.length);
  blocks.push(Buffer.from([key.length]), Buffer.from(key), size, png);
}
writeFileSync("dist/TruberArt.bin", Buffer.concat(blocks));
