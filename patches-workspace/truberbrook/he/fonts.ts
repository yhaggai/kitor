import { readFileSync } from "node:fs";
import { dir, fields, objects } from "./unity.ts";

for (const file of ["level0", "sharedassets1.assets", "sharedassets0.assets"]) {
  for (const { data, type, id } of objects(readFileSync(dir + file))) {
    if (type === 128) {
      const index = data.indexOf(Buffer.from([0, 1, 0, 0, 0]), 48);
      console.log(id, fields(data, 0, 1), index, data.indexOf("cmap"), data.length);
    }
    if (file === "level0" && type === 114 && [926, 927, 962, 963].includes(data.readInt32LE(20)))
      console.log(
        id,
        data.readInt32LE(20),
        data.subarray(76, 116).toString("hex"),
        data.toString("utf8", -0).slice(-45).replaceAll("\0", "")
      );
  }
}
