import assert from "node:assert/strict";
import test from "node:test";
import { menu, pack } from "./menu.ts";

test("AGS sprite packets preserve row boundaries and every pixel at fixed record sizes", () => {
  const width = 153;
  const src = Buffer.alloc(width * 4 * 4);
  for (let i = 0; i < width * 4; i++) {
    src.writeUInt32LE(i % width < 105 ? 0xf0012300 : i * 65537, i * 4);
  }
  for (const size of [820, 821, 822, 823, 824, 2200, 2421]) {
    const record = pack(src, width, size);
    assert.equal(record.length, size);
    const decoded = Buffer.alloc(src.length);
    let p = 0,
      out = 0;
    while (p < size) {
      const code = record.readInt8(p++);
      assert(code !== -128);
      const count = 1 + Math.abs(code);
      assert(((out / 4) % width) + count <= width);
      for (let i = 0; i < count; i++) {
        out = decoded.writeUInt32LE(record.readUInt32LE(p), out);
        if (code >= 0) p += 4;
      }
      if (code < 0) p += 4;
    }
    assert.equal(out, src.length);
    assert.deepEqual(decoded, src);
  }
});

test("all localized graphical controls derive plain text from pointed Hebrew", () => {
  assert.equal(menu.size, 48);
  for (const label of menu.values()) {
    assert.match(label, /\p{M}/u);
    assert.match(label.replace(/\p{M}/gu, ""), /^[א-ת' ]+$/);
  }
});
