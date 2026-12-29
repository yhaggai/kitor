import assert from "node:assert/strict";

// AGS right-aligns RTL overlays to their field edge. The shipped 500px
// fields put tutorial and confirmation text outside the 320px viewport.
// These SCOM offsets are for fingerprinted Steam build 27697428 only.
export function startup(game: Buffer) {
  const modules: [number, number[]][] = [
    [
      23012,
      [
        13931, 14052, 14491, 14585, 14747, 97347, 97405, 97495, 101114, 101172, 101262, 103092,
        103150, 103240,
      ],
    ],
    [3934972, [158553, 158627, 158717, 158852]],
  ];
  const geometry = new Map([
    [19, [114, 88, 16]],
    [39, [114, 98, 34]],
    [132, [130, 49, 130]],
    [137, [130, 49, 130]],
  ]);
  for (const [p, words] of modules) {
    assert.equal(game.toString("ascii", p, p + 4), "SCOM");
    const start = p + 20 + game.readUInt32LE(p + 8);
    if (p === 23012) {
      const startup: number[] = [];
      for (let k = 18500; k < 19700; k++)
        if (
          game.readInt32LE(start + 4 * k) === 500 &&
          geometry.has(game.readInt32LE(start + 4 * k + 20))
        )
          startup.push(k);
      assert.equal(startup.length, 3);
      words.push(...startup);
    }
    for (const word of words) {
      const off = start + 4 * word;
      assert.equal(game.readInt32LE(off), 500);
      const y = game.readInt32LE(off + 20);
      const [x, width, top] = geometry.get(y)!;
      assert.equal(game.readInt32LE(off + 40), x);
      game.writeInt32LE(width, off);
      game.writeInt32LE(top, off + 20);
    }
  }
}

// The tutorial uses ten authored lines in a 96 px body area. Use the
// compact kiosk face in both calls that render the body, keeping the
// regular font for the title and Continue. Preserve every code address.
export function guideFont(game: Buffer) {
  const p = 23012,
    code = p + 20 + game.readUInt32LE(p + 8);
  const end = code + 4 * game.readUInt32LE(p + 12) + game.readUInt32LE(p + 16);
  assert.equal(end, 1476414);
  const count = game.readUInt32LE(end);
  const types: number[] = [],
    words: number[] = [];
  const replace = new Set([14052 - 7, 14747 - 7]);
  for (let i = 0; i < count; i++) {
    const word = game.readUInt32LE(end + 4 + count + 4 * i),
      type: number = game[end + 4 + i];
    if (!replace.delete(word)) {
      types.push(type);
      words.push(word);
      continue;
    }
    assert.equal(type, 4);
    const at = code + 4 * (word - 2);
    assert.deepEqual(
      [0, 4, 8, 12, 16].map((k) => game.readInt32LE(at + k)),
      [6, 2, 2649, 7, 3]
    );
    // Literal font 14 into AX, then a source line marker.
    [6, 3, 14, 36, word < 14100 ? 719 : 748].forEach(
      (n, k) => void game.writeInt32LE(n, at + 4 * k)
    );
  }
  assert.equal(replace.size, 0);
  // Two obsolete import fixups free ten bytes. Append them as zero
  // padding to the string pool so the next AGS section stays in place.
  game.writeUInt32LE(game.readUInt32LE(p + 16) + 10, p + 16);
  game.fill(0, end, end + 10);
  game.writeUInt32LE(words.length, end + 10);
  Buffer.from(types).copy(game, end + 14);
  words.forEach((w, i) => void game.writeUInt32LE(w, end + 14 + words.length + 4 * i));
  assert.equal(end + 14 + words.length * 5, end + 4 + count * 5);
}
