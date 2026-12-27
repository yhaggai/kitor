import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { encode, fields, objects } from "../../truberbrook/he/unity.ts";

// Require a local Material._MainTex reference to a matching Texture2D on
// each depot. Material names sometimes differ from their texture names.
export function verifyMaterials(data: string, stage: string) {
  const pending = new Set(
    readdirSync(stage)
      .filter((n) => n.endsWith(".png") && !n.endsWith("-preview.png"))
      .map((n) => n.slice(0, -4))
  );
  assert.equal(pending.size, 43);
  for (const index of [8, 9, 11, 20, 21, 29, 34, 40, 52, 65, 76, 88]) {
    const entries = objects(readFileSync(join(data, "sharedassets" + index + ".assets")));
    const textures = new Map(entries.filter((o) => o.type === 28).map((o) => [o.id, o.data]));
    for (const { type, data: material } of entries) {
      if (type !== 21) continue;
      const k = material.indexOf("_MainTex");
      if (k < 4 || material.readInt32LE(k - 4) !== 8 || material.readInt32LE(k + 8) !== 0) continue;
      const texture = textures.get(Number(material.readBigInt64LE(k + 12)));
      if (!texture) continue;
      const [name] = fields(texture, 0, 1);
      if (!pending.has(name)) continue;
      const png = readFileSync(join(stage, name + ".png"));
      const offset = encode(name).length + 8;
      assert.equal(texture.readUInt32LE(offset), png.readUInt32BE(16), name);
      assert.equal(texture.readUInt32LE(offset + 4), png.readUInt32BE(20), name);
      pending.delete(name);
    }
  }
  assert.equal(pending.size, 0, [...pending].join(", "));
}
