import assert from "node:assert/strict";
import descriptions from "./achievement-descriptions.json" with { type: "json" };
import { drawings } from "./hebrew-glyphs.ts";
import pages from "./pages.json" with { type: "json" };
export const kiosk = new Set(pages);
export const guide = new Set([
  "5380683921776ff2-1",
  "22eff7b0059beef6-1",
  "5aaa909ac7ee022a-1",
  "94bee8fa4a930714-1",
  "bc12c83f9051d545-1",
  "cd1c931e3ac8b3d2-1",
  "335df43cc5b136a3-1",
  "1f93af113cb557d6-1",
  "6af7debce7dc5381-1",
  "8978fcd88bec1fd0-1",
  "079934a7a3eec697-1",
  "b4baa17b78c2d527-1",
]);
export const compact = new Set([...pages, ...descriptions, ...guide]);
export function panel(game: Buffer) {
  assert.equal(game.indexOf("Label17", 5961587), 5961611);
  assert.equal(game.readInt32LE(5962137), 7);
  game.writeInt32LE(14, 5962137);
  assert.equal(game.readInt32LE(5964119), 7);
  game.writeInt32LE(14, 5964119);
  const base = 4056 + 20 * 14;
  assert.deepEqual(
    [0, 4, 8, 12, 16].map((n) => game.readInt32LE(base + n)),
    [13, 1, -1, 0, 0]
  );
  game.writeInt32LE(8, base + 16);
}
// Six body rows with a one-pixel ascender and descender.
export function small(letter: string) {
  const [top, pat] = drawings[letter];
  const rows = pat.split("/");
  const width = rows[0].length + 1;
  const bits = Buffer.alloc(8);
  for (let i = 0; i < rows.length; i++) {
    const y = 7 - top + i;
    const dest = y < 0 ? 0 : y > 6 ? 7 : 1 + Math.round((y * 5) / 6);
    bits[dest] |= parseInt(rows[i].replaceAll("#", "1").replaceAll(".", "0").padEnd(8, "0"), 2);
  }
  return Buffer.concat([Buffer.from([width, 0, 8, 0]), bits]);
}
