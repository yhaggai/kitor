import { readFileSync } from "node:fs";
const key = Buffer.from("Avis Durgan");

function inspect(file: string) {
  const data = readFileSync(file);
  let cursor = 0;
  function take(size: number) {
    if (size > data.length - cursor) throw Error(file + ": truncated translation");
    const value = data.subarray(cursor, cursor + size);
    cursor += size;
    return value;
  }
  function block(type: number) {
    if (take(4).readInt32LE() !== type) throw Error(file + ": unsupported AGS block order");
    return take(take(4).readUInt32LE());
  }
  if (take(15).toString() !== "AGSTranslation\0") throw Error(file + ": invalid AGS header");
  const identity = block(2);
  if (identity.length < 8) throw Error(file + ": truncated identity");
  const dictionary = block(1);
  let offset = 0;
  function readString() {
    if (offset + 4 > dictionary.length) throw Error(file + ": missing dictionary terminator");
    const size = dictionary.readUInt32LE(offset);
    offset += 4;
    if (size > dictionary.length - offset) throw Error(file + ": truncated string");
    const bytes = dictionary.subarray(offset, offset + size);
    offset += size;
    const decoded = Buffer.from(bytes);
    for (let i = 0; i < decoded.length; i++) decoded[i] -= key[i % key.length];
    return decoded;
  }

  function clean(bytes: Buffer) {
    return bytes.at(-1) === 0 ? bytes.subarray(0, -1) : bytes;
  }

  const keys: string[] = [];
  let terminated = 0;
  for (;;) {
    const source = readString();
    const target = readString();
    if (source.at(-1) === 0) terminated++;
    if (target.at(-1) === 0) terminated++;
    if (!clean(source).length && !clean(target).length) break;
    keys.push(clean(source).toString("hex"));
  }
  if (offset !== dictionary.length) throw Error(file + ": unexpected trailing dictionary data");
  const unique = new Set(keys);
  console.log(
    JSON.stringify({
      file,
      gameId: identity.readUInt32LE(),
      entries: keys.length,
      uniqueKeys: unique.size,
      nulTerminatedStrings: terminated,
      stringsIncludingEndPair: 2 * (keys.length + 1),
    })
  );
  return { keys, unique };
}

const files = process.argv.slice(2);
if (files.length < 1 || files.length > 2)
  throw Error("Usage: node inspect-tra.ts source.tra [stock.tra]");
const source = inspect(files[0]);
if (files.length === 2) {
  const stock = inspect(files[1]);
  console.log(
    JSON.stringify({ matchingSourceEntries: source.keys.filter((k) => stock.unique.has(k)).length })
  );
}
