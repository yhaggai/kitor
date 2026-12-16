import { readdirSync, readFileSync } from "node:fs";
import { dir, fields, objects } from "./unity.ts";

for (const f of readdirSync(dir).filter((x) => /\.assets$|^level\d+$/.test(x))) {
  for (const { type, id, data } of objects(readFileSync(dir + f))) {
    if (
      type === 128 ||
      (type === 115 &&
        /^(Text|Dropdown|AGGui|TextMeshProUGUI|.*Menu.*)$/.test(fields(data, 0, 1)[0] ?? ""))
    )
      console.log(f, id, type, fields(data, 0, 1)[0], data.length);
    if (type === 114 && data.includes("English") && data.includes("Deutsch") && f === "level1")
      console.log(
        id,
        data.readInt32LE(20),
        data
          .toString("utf8", data.indexOf("English"), data.indexOf("English") + 220)
          .replaceAll("\0", "")
      );
  }
}
