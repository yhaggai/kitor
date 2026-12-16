import assert from "node:assert/strict";
import fs from "node:fs";

const reviewed: { id: string; english: string; script: string; index: number; sprite: number }[] =
  JSON.parse(fs.readFileSync("room-label-review.json", "utf8"));

// Match the display slot (block 5) with its scripting name (block 9)
// and initial sprite in the main room block. Do not translate script names.
export function verifyObject(name: string, data: Buffer) {
  for (const row of reviewed.filter((r) => r.id.startsWith(name + "."))) {
    const seen = new Set<number>();
    for (let b = 2; data[b] !== 255; ) {
      const type = data[b++];
      if (!type) b += 16;
      const size = Number(data.readBigUInt64LE(b));
      b += 8;
      let p = b;
      b += size;
      if (![1, 5, 9].includes(type)) continue;
      seen.add(type);
      const skip = () => {
        p += 4 + data.readUInt32LE(p);
      };
      if (type === 1) {
        p += 6 + 2 * data.readUInt16LE(p + 4);
        const count = data.readUInt32LE(p);
        p += 4 + 4 * count;
        for (let i = 0; i < 2 * count; i++) skip();
        assert.equal(data.readUInt32LE(p), 0);
        p += 12;
        assert(row.index < data.readUInt16LE(p));
        assert.equal(data.readUInt16LE(p + 2 + 10 * row.index), row.sprite);
      } else {
        assert(row.index < data[p++]);
        for (let i = 0; i < row.index; i++) skip();
        const value = data.toString("latin1", p + 4, p + 4 + data.readUInt32LE(p));
        if (type === 5) assert.equal(name + "." + (p + 4), row.id);
        assert.equal(value, type === 5 ? row.english : row.script);
      }
    }
    assert.deepEqual(seen, new Set([1, 5, 9]));
  }
}
