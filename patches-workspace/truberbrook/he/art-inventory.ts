import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dir, fields, objects } from "./unity.ts";

mkdirSync("dist/art", { recursive: true });
const entries = [];
for (const file of readdirSync(dir).filter((x) => /\.assets$|^level\d+$/.test(x))) {
  for (const { type, id, data } of objects(readFileSync(dir + file))) {
    if (type === 114 && data.length >= 56 && Number(data.readBigInt64LE(20)) === 491)
      console.log(file, id, data.toString("hex", 32));
    if (![28, 213, 329].includes(type)) continue;
    const name = fields(data, 0, 1)[0] ?? "";
    const offset = 4 + 4 * Math.ceil(Buffer.byteLength(name) / 4);
    entries.push({
      file,
      id,
      type,
      name,
      info: type === 28 ? [8, 12, 20].map((i) => data.readInt32LE(offset + i)) : [],
    });
  }
}
writeFileSync("dist/art/index.json", JSON.stringify(entries));
