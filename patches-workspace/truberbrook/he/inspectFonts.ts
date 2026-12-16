import { readFileSync } from "node:fs";
import { dir, objects } from "./unity.ts";

for (const file of ["sharedassets0.assets", "sharedassets1.assets", "resources.assets"]) {
  for (const { type, id, data } of objects(readFileSync(dir + file))) {
    if (type !== 128) continue;
    const p = data.indexOf(Buffer.from([0, 1, 0, 0]), 60);
    console.log(file, id, p, data.length, data.subarray(64, 108).toString("hex"));
  }
}
