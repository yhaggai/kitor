import { readFileSync, writeFileSync } from "node:fs";

const b = readFileSync(process.argv[2] + "/OpenRoads_Data/resources.assets");
for (const table of [
  "MenuTexts",
  "Helenshouse_explorable",
  "Carsequence1",
  "Carsequence2",
  "Carsequence3",
  "MobileHome",
  "Motelroom",
  "Houseboat",
  "CharacterNames",
  "TessReactions",
]) {
  let p = b.indexOf("I2_" + table);
  if (p < 4) throw Error(table);
  p = ((p + table.length + 6) & ~3) + 12;
  function int() {
    p += 4;
    return b.readUInt32LE(p - 4);
  }
  function str() {
    const size = int();
    const s = b.toString("utf8", p, p + size);
    p = (p + size + 3) & ~3;
    return s;
  }
  const count = int();
  const rows = [];
  for (let i = 0; i < count; i++) {
    const id = str();
    int();
    const n = int();
    if (n !== 14) throw Error([p, n, id.slice(0, 30)].join(" "));
    const en = str();
    for (let j = 1; j < n; j++) str();
    str();
    int();
    rows.push({ id, en });
  }
  writeFileSync("preview/" + table + ".json", JSON.stringify(rows, null, 2));
  console.log(table, rows.length);
}
