import { homedir } from "node:os";
export const dir =
  process.env.KITOR_TRUBER_SOURCE ??
  homedir() +
    "/Library/Application Support/Steam/steamapps/common/Truberbrook/Truberbrook.app/Contents/Resources/Data/";
export function objects(b: Buffer) {
  if (b.readUInt32BE(8) !== 17 || b.readUInt32BE(4) !== b.length)
    throw Error("Unexpected Unity format");
  const base = b.readUInt32BE(12);
  let p = b.indexOf(0, 20) + 5;
  if (b[p++]) throw Error("Unexpected type tree");
  function int() {
    const v = b.readInt32LE(p);
    p += 4;
    return v;
  }
  const types = Array.from({ length: int() }, () => {
    const type = int();
    p += type === 114 ? 35 : 19;
    return type;
  });
  return Array.from({ length: int() }, () => {
    p = Math.ceil(p / 4) * 4;
    const id = Number(b.readBigInt64LE(p));
    p += 8;
    const meta = p,
      start = base + int(),
      size = int(),
      type = types[int()];
    if (!type || start < base || start + size > b.length) throw Error("Invalid object");
    return { id, meta, type, start, size, data: b.subarray(start, start + size) };
  });
}
export function fields(b: Buffer, p: number, count: number) {
  const result: string[] = [];
  for (let j = 0; j < count; j++) {
    if (p + 4 > b.length) return [];
    const n = b.readUInt32LE(p);
    p += 4;
    if (p + n > b.length) return [];
    result.push(b.toString("utf8", p, p + n));
    p += Math.ceil(n / 4) * 4;
  }
  return result;
}

export function encode(value: string) {
  const text = Buffer.from(value);
  const field = Buffer.alloc(4 + Math.ceil(text.length / 4) * 4);
  field.writeUInt32LE(text.length);
  text.copy(field, 4);
  return field;
}
export function rebuild(b: Buffer, changes: Map<number, Buffer>) {
  const entries = objects(b).sort((a, b) => a.start - b.start);
  const base = b.readUInt32BE(12);
  const header = Buffer.from(b.subarray(0, base));
  const chunks: Buffer[] = [header];
  let cursor = base;
  for (const e of entries) {
    const data = changes.get(e.id) ?? e.data;
    const padding = (8 - (cursor % 8)) % 8;
    chunks.push(Buffer.alloc(padding), data);
    cursor += padding;
    header.writeUInt32LE(cursor - base, e.meta);
    header.writeUInt32LE(data.length, e.meta + 4);
    cursor += data.length;
  }
  header.writeUInt32BE(cursor, 4);
  const out = Buffer.concat(chunks);
  const expected = new Map(entries.map((e) => [e.id, changes.get(e.id) ?? e.data]));
  for (const e of objects(out))
    if (!e.data.equals(expected.get(e.id)!)) throw Error("Object mismatch " + e.id);
  for (const id of changes.keys()) if (!expected.has(id)) throw Error("Unknown object " + id);
  return out;
}
