import assert from "node:assert/strict";
import fs from "node:fs";
import { clusters } from "./rtl.ts";

// Save data can retain encoded UI strings. Never recycle a glyph index.
export function glyphOrder(): string[] {
  const order: string[] = JSON.parse(fs.readFileSync("glyph-order.json", "utf8"));
  assert.equal(new Set(order).size, order.length);
  assert.deepEqual(
    order.slice(0, 27),
    Array.from({ length: 27 }, (_, i) => String.fromCharCode(1488 + i))
  );
  for (const glyph of order) assert.deepEqual(clusters(glyph), [glyph]);
  return order;
}
