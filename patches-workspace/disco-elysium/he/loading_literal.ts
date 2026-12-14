// The game's loading screen reads this literal directly, outside the lockits.
export function replaceLoadingLabel(source: Buffer): Buffer {
  const arabic = Buffer.from("تحميل");
  const label = Buffer.from("Loading");
  const table = source.readUInt32LE(8);
  const tableSize = source.readUInt32LE(12);
  const data = source.readUInt32LE(16);
  const dataSize = source.readUInt32LE(20);
  if (
    source.readUInt32LE(0) !== 0xfab11baf ||
    source.readUInt32LE(4) !== 27 ||
    table < 24 ||
    tableSize % 8 ||
    table + tableSize > data ||
    data + dataSize > source.length
  ) {
    throw new Error("Unsupported IL2CPP string literal table");
  }
  const entries = [];
  for (let entry = table; entry < table + tableSize; entry += 8) {
    const size = source.readUInt32LE(entry);
    const start = source.readUInt32LE(entry + 4);
    if (start + size > dataSize) throw new Error("IL2CPP string literal outside its data section");
    entries.push({ entry, size, start });
  }
  const matches = entries.filter(({ size, start }) =>
    source.subarray(data + start, data + start + size).equals(arabic)
  );
  if (matches.length !== 1)
    throw new Error(`Expected one Arabic loading literal, found ${matches.length}`);
  const match = matches[0];
  if (
    label.length > arabic.length ||
    entries.some(
      ({ entry, size, start }) =>
        entry !== match.entry &&
        size &&
        start < match.start + arabic.length &&
        match.start < start + size
    )
  ) {
    throw new Error("Loading literal cannot be safely replaced in place");
  }
  const result = Buffer.from(source);
  result.writeUInt32LE(label.length, match.entry);
  result.fill(0, data + match.start, data + match.start + arabic.length);
  label.copy(result, data + match.start);
  return result;
}
