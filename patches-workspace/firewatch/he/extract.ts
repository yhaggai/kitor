import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { encode, fields, objects } from "../../truberbrook/he/unity.ts";
import { supplementalKeys } from "./documents.ts";

const tables = objects(readFileSync(process.argv[2])).filter(
  (object) => object.type === 114 && object.data.readInt32LE(20) === 877
);
assert.equal(tables.length, 735);
const rows = new Map<string, string[]>();
for (const { id, data } of tables) {
  const [scene] = fields(data, 28, 1);
  let offset = 32 + encode(scene).length;
  const count = data.readUInt32LE(offset - 4);
  for (let index = 0; index < count; index++) {
    const pair = fields(data, offset, 2);
    assert.equal(pair.length, 2);
    for (const value of pair) {
      const field = encode(value);
      assert.deepEqual(data.subarray(offset, offset + field.length), field);
      offset += field.length;
    }
    const key = JSON.stringify([scene, pair[0]]);
    const ids = rows.get(key) ?? [];
    ids.push(`${id}:${index}`);
    rows.set(key, ids);
  }
  assert.equal(offset, data.length);
}
const known = new Set<string>();
for (const key of rows.keys()) {
  const [scene, text] = JSON.parse(key);
  if (scene === "localization") known.add(text);
}
for (const [text, ids] of supplementalKeys(dirname(process.argv[2]), known)) {
  rows.set(JSON.stringify(["localization", text]), ids);
}
const csv = ["ids,scene,english,hebrew"];
for (const [key, ids] of rows) {
  const [scene, english]: string[] = JSON.parse(key);
  csv.push(
    [ids.join(" "), scene, english, ""]
      .map((value) => '"' + value.replaceAll('"', '""') + '"')
      .join(",")
  );
}
writeFileSync(process.argv[3], csv.join("\n") + "\n", { flag: "wx" });
console.log(rows.size);
