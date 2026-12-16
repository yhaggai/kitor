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

// These display names collide with prefixes of typewritten location captions.
// Room 36's "Brook" is the broom, while room 59 has a stream. Only rewrite
// length-preserving display bytes in the staged archive, never script IDs.
export const separateLabels = new Map<string, [string, string]>([
  ["room25.crm.553909", ["Man", "~25"]],
  ["room27.crm.289", ["Wall", "~027"]],
  ["room36.crm.331998", ["Brook", "~0036"]],
  ["room59.crm.301", ["Brook", "~0059"]],
]);

export function lookupKey(id: string, english: string) {
  const pair = separateLabels.get(id);
  if (!pair) return english;
  assert.equal(pair[0], english, id);
  assert.equal(pair[1].length, english.length, id);
  return pair[1];
}

// The archive hash pins the control layout. Buttons and labels share a
// six-integer header followed by a script name and event handler names.
export function guiControls(data: Buffer, record: RecordLabel) {
  const start = data.indexOf("btnInvScrollLeft\0", 8_000_000, "ascii") - 28;
  assert.equal(start, 8272840);
  let pos = start;
  const int = () => {
    const value = data.readUInt32LE(pos);
    pos += 4;
    return value;
  };
  function cString() {
    const end = data.indexOf(0, pos);
    assert(end >= pos && end - pos < 256);
    const value = data.toString("latin1", pos, end);
    pos = end + 1;
    return value;
  }
  const controls = [];
  for (const kind of ["button", "label"]) {
    const count = int();
    assert.equal(count, kind === "button" ? 227 : 63);
    for (let i = 0; i < count; i++) {
      const flags = int();
      const x = int() | 0,
        y = int() | 0,
        width = int(),
        height = int();
      int(); // z order
      const name = cString();
      const eventCount = int();
      assert(eventCount <= 4);
      const events = Array.from({ length: eventCount }, cString);
      const sprites =
        kind === "button" ? { normal: int() | 0, hover: int() | 0, pressed: int() | 0 } : undefined;
      if (sprites) pos += 24;
      const length = int();
      assert(pos + length <= data.length);
      const id = "gui." + pos;
      const bytes = data.subarray(pos, pos + length);
      record(id, kind, bytes);
      controls.push({
        id,
        kind,
        name,
        flags,
        x,
        y,
        width,
        height,
        events,
        sprites,
        english: bytes.toString("latin1"),
      });
      pos += length + (kind === "button" ? 4 : 12);
    }
  }
  assert.equal(pos, 8303883);
  return { start, end: pos, controls };
}

// Cross-check the AGS v11 sprite index with the v12 sprite set. Offsets
// are relative to the set, not the enclosing game archive.
export function buttonArtwork(
  archive: Buffer,
  controls: ReturnType<typeof guiControls>["controls"]
) {
  const idx = archive.subarray(40136, 40136 + 205236);
  const set = archive.subarray(86361361, 86361361 + 1459211320);
  assert.equal(idx.toString("ascii", 0, 8), "SPRINDEX");
  assert.equal(idx.readUInt32LE(8), 11);
  assert.equal(set.readUInt16LE(0), 12);
  assert.equal(set.readUInt32LE(16), idx.readUInt32LE(12));
  const count = idx.readUInt32LE(20);
  assert.equal(24 + 12 * count, idx.length);
  const refs = new Map<number, { name: string; id: string; state: string }[]>();
  for (const { name, id, sprites } of controls) {
    for (const [state, n] of Object.entries(sprites ?? {})) {
      if (n === 0 || n === -1) continue;
      if (n === 166257 && state === "pressed") {
        console.warn("Out-of-range pressed sprite in original game", name, n);
        continue;
      }
      assert(n > 0 && n < count, name);
      const uses = refs.get(n) ?? [];
      uses.push({ name, id, state });
      refs.set(n, uses);
    }
  }
  return [...refs].map(([sprite, uses]) => {
    const offset = Number(idx.readBigUInt64LE(24 + 4 * count + 8 * sprite));
    assert(offset >= 28 && offset + 8 <= set.length, String(sprite));
    const width = idx.readUInt16LE(24 + 2 * sprite);
    const height = idx.readUInt16LE(24 + 2 * count + 2 * sprite);
    assert.equal(set.readUInt16LE(offset + 4), width);
    assert.equal(set.readUInt16LE(offset + 6), height);
    return {
      sprite,
      uses,
      width,
      height,
      offset,
      depth: set[offset],
      format: set[offset + 1],
      compression: set[offset + 3],
    };
  });
}
