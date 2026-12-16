import assert from "node:assert/strict";

// AGS SCOM v90. Associate string relocations with nearby imported symbols.
// Adjacency alone does not prove that a string is passed to that function.
export function scriptUses(data: Buffer, name: string, p: number, start: number, stop: number) {
  const count = data.readUInt32LE(stop);
  const types = stop + 4;
  const positions = types + count;
  let cursor = positions + 4 * count;
  const imports: string[] = [];
  const total = data.readUInt32LE(cursor);
  cursor += 4;
  for (let i = 0; i < total; i++) {
    const end = data.indexOf(0, cursor);
    assert(end >= cursor);
    imports.push(data.toString("latin1", cursor, end));
    cursor = end + 1;
  }
  const code = p + 20 + data.readUInt32LE(p + 8);
  const refs: { word: number; kind: number; value: number }[] = [];
  for (let i = 0; i < count; i++) {
    const kind = data[types + i];
    if (kind !== 3 && kind !== 4) continue;
    const word = data.readUInt32LE(positions + 4 * i);
    assert(code + 4 * word < start);
    const value = data.readUInt32LE(code + 4 * word);
    if (kind === 3) assert(start + value < stop);
    else assert(value < imports.length);
    refs.push({ word, kind, value });
  }
  refs.sort((a, b) => a.word - b.word);
  return refs.flatMap(({ word, kind, value }, i) => {
    if (kind !== 3) return [];
    const next = refs[i + 1];
    const symbol = next?.kind === 4 ? imports[next.value] : null;
    const following = refs[i + 2];
    const method =
      following?.kind === 4 && next?.kind === 4 && following.word - next.word <= 20
        ? imports[following.value]
        : null;
    const end = Math.min(start, code + 4 * (word + 26), next ? code + 4 * next.word : start);
    const words = [];
    for (let j = code + 4 * (word + 1); j < end; j += 4) words.push(data.readInt32LE(j));
    const after =
      next && code + 4 * (next.word + 3) <= start
        ? [
            data.readInt32LE(code + 4 * (next.word + 1)),
            data.readInt32LE(code + 4 * (next.word + 2)),
          ]
        : [];
    return [
      {
        method,
        after,
        id: name + "." + (start + value),
        word,
        symbol,
        distance: next ? next.word - word : null,
        words,
      },
    ];
  });
}
