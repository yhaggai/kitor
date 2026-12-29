import assert from "node:assert/strict";

type RecordLabel = (id: string, kind: string, bytes: Buffer) => void;

// AGS string lengths exclude the four-byte length itself. The character
// script identifier precedes the display name and must never be translated.
function strings(data: Buffer, start: number, limit: number) {
  let pos = start;
  function count() {
    assert(pos + 4 <= limit);
    const n = data.readUInt32LE(pos);
    pos += 4;
    return n;
  }
  function read() {
    const length = count();
    const offset = pos;
    pos += length;
    assert(pos <= limit, String(offset));
    return { offset, bytes: data.subarray(offset, pos) };
  }
  return { count, read, position: () => pos };
}

export function gameLabels(data: Buffer, record: RecordLabel) {
  const ext = data.lastIndexOf("v361_objnames");
  assert(ext > 0);
  const start = ext + 24;
  const end = start + Number(data.readBigUInt64LE(ext + 16));
  assert(end <= data.length);
  const table = strings(data, start, end);
  table.read(); // game title
  table.read(); // save folder
  const chars = table.count();
  assert.equal(chars, data.readUInt32LE(0x6fa));
  for (let i = 0; i < chars; i++) {
    table.read();
    const { offset, bytes } = table.read();
    record("gui." + offset, "character", bytes);
  }
  const items = table.count();
  assert.equal(items, data.readUInt16LE(0x706));
  for (let i = 0; i < items; i++) {
    const { offset, bytes } = table.read();
    record("gui." + offset, "item", bytes);
  }
  return ext;
}

export function roomLabels(data: Buffer, name: string, record: RecordLabel) {
  assert.equal(data.readUInt16LE(0), 33, name);
  let pos = 2;
  while (data[pos] !== 255) {
    const type = data[pos++];
    if (!type) pos += 16;
    const size = Number(data.readBigUInt64LE(pos));
    pos += 8;
    const end = pos + size;
    assert(end <= data.length, name);
    if (type === 1 || type === 5) {
      const kind = type === 1 ? "hotspot" : "object";
      // Main block starts with pixel depth, walk-behind count and baselines,
      // then hotspot count and one pair of 16-bit walk coordinates per entry.
      const countPos = pos + 6 + 2 * data.readUInt16LE(pos + 4);
      const count = type === 1 ? data.readUInt32LE(countPos) : data[pos];
      assert(count <= 256, name);
      const table = strings(data, type === 1 ? countPos + 4 + count * 4 : pos + 1, end);
      for (let i = 0; i < count; i++) {
        const { offset, bytes } = table.read();
        if (type === 1 && (!i || bytes.toString("latin1") === "Hotspot " + i)) continue;
        record(name + "." + offset, kind, bytes);
      }
      if (type === 5) assert.equal(table.position(), end, name);
    }
    pos = end;
  }
  assert.equal(pos + 1, data.length, name);
}
