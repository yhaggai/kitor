import { readFileSync } from "node:fs";
import { dir, fields, objects } from "./unity.ts";

const match = new RegExp(process.argv[2] ?? "^$");
for (const { type, data } of objects(readFileSync(dir + "resources.assets"))) {
  if (type !== 114 || data.readInt32LE(20) !== 330) continue;
  const row = fields(data, 28, 25);
  if (match.test(row[0]!)) console.log(row[0], row[2], row[5], row[6]);
}
