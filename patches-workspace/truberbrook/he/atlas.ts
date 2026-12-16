import { readFileSync } from "node:fs";
import { dir, fields, objects } from "./unity.ts";

for (const file of [
  "level0",
  "sharedassets1.assets",
  "sharedassets0.assets",
  "resources.assets",
  "globalgamemanagers.assets",
]) {
  for (const { data, type, id } of objects(readFileSync(dir + file))) {
    const name = fields(data, type === 114 ? 28 : 0, 1)[0];
    if (name && /SDF|Alegreya|fontasset/i.test(name))
      console.log(file, id, type, name, data.length);
    if (file === "level0" && id === 193)
      console.log(data.subarray(180, 340).toString("hex").match(/.{8}/g)?.join(" "));
  }
}
for (const { data, type, id } of objects(readFileSync(dir + "sharedassets0.assets"))) {
  if (![6, 19, 40].includes(id)) continue;
  if (id === 6) {
    for (const key of ["_TextureWidth", "_TextureHeight", "_GradientScale"]) {
      const i = data.indexOf(key);
      console.log(key, i, data.readFloatLE(i + 16));
    }
    continue;
  }
  for (let i = 0; i < Math.min(data.length, 400); i += 16)
    console.log(
      i,
      data
        .subarray(i, i + 16)
        .toString("hex")
        .match(/.{8}/g)
        ?.join(" "),
      [0, 4, 8, 12]
        .map((j) => {
          const v = data.readFloatLE(i + j);
          return Math.abs(v) > 0.001 && Math.abs(v) < 10000 ? v : data.readInt32LE(i + j);
        })
        .join(" ")
    );
}
