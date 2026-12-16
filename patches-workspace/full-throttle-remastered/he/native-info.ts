export interface NativeRecord {
  index: number;
  key: Buffer;
  text: Buffer;
  pointer: number;
}

export interface NativeEdit {
  key: Buffer;
  original: Buffer;
  replacement: Buffer;
}

function readField(data: Buffer, at: number): Buffer {
  const target = at + data.readUInt32LE(at);
  const end = data.indexOf(0, target);
  if (target >= data.length || end === -1) throw new Error(`Invalid text pointer at ${at}`);
  return data.subarray(target, end);
}

export function* records(data: Buffer, speech: boolean): Generator<NativeRecord> {
  const size = speech ? 32 : 8;
  const count = data.readUInt32LE(0);
  if (4 + count * size > data.length) throw new Error("Record table is truncated");
  for (let index = 0; index < count; index++) {
    const pointer = (index + 1) * size;
    yield { index, pointer, key: readField(data, pointer - 4), text: readField(data, pointer) };
  }
}

export function applyEdits(
  source: Buffer,
  speech: boolean,
  edits: ReadonlyMap<number, NativeEdit>
): Buffer {
  const output = Buffer.from(source);
  const chunks = [output];
  const remaining = new Map(edits);
  let size = source.length;
  for (const { index, key, text, pointer } of records(source, speech)) {
    const edit = remaining.get(index);
    if (!edit) continue;
    remaining.delete(index);
    if (!key.equals(edit.key) || !text.equals(edit.original))
      throw new Error(`Source changed at row ${index}`);
    if (edit.replacement.includes(0)) throw new Error(`Replacement contains a NUL at row ${index}`);
    if (text.equals(edit.replacement)) continue;
    output.writeUInt32LE(size - pointer, pointer);
    chunks.push(edit.replacement, Buffer.from([0]));
    size += edit.replacement.length + 1;
  }
  if (remaining.size)
    throw new Error(`Invalid row numbers: ${[...remaining.keys()].sort((a, b) => a - b)}`);
  return Buffer.concat(chunks, size);
}
