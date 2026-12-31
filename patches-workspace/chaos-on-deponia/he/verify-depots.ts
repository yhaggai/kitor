import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync } from "node:fs";
import { join } from "node:path";

const steam = join(process.env.HOME!, "Library/Application Support/Steam");
const root = join(steam, "Steam.AppBundle/Steam/Contents/MacOS/steamapps/content/app_220740");
function fields(data: Buffer) {
  let pos = 0;
  function integer() {
    let value = 0;
    for (let shift = 0; shift <= 49; shift += 7) {
      assert(pos < data.length);
      const byte = data[pos++]!;
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw Error("Invalid integer");
  }
  const result = new Map<number, Buffer[]>();
  while (pos < data.length) {
    const key = integer();
    if (key % 8 === 0) {
      integer();
      continue;
    }
    assert.equal(key % 8, 2);
    const length = integer();
    assert(pos + length <= data.length);
    const id = Math.floor(key / 8);
    result.set(id, [...(result.get(id) ?? []), data.subarray(pos, pos + length)]);
    pos += length;
  }
  return result;
}
const seen = new Set<string>();
for (const manifest of ["220751_971671553140176935", "220752_5184475943799254717"]) {
  const data = readFileSync(join(steam, "depotcache", manifest + ".manifest"));
  assert.equal(data.readUInt32LE(), 0x71f617d0);
  for (const entry of fields(data.subarray(8, 8 + data.readUInt32LE(4))).get(1)!) {
    const row = fields(entry);
    const expected = row.get(5)![0]!;
    if (expected.equals(Buffer.alloc(20))) continue;
    const name = row.get(1)![0]!.toString().replaceAll("\\", "/");
    assert(name.startsWith("Deponia2.app/") && !name.split("/").includes("..") && !seen.has(name));
    const sha = createHash("sha1");
    for await (const chunk of createReadStream(join(root, "depot_" + manifest.split("_")[0], name)))
      sha.update(chunk);
    assert(sha.digest().equals(expected), name);
    seen.add(name);
  }
}
assert.equal(seen.size, 351);
console.log("Steam manifests verified", seen.size);
