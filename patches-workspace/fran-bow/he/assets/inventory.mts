import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Fran Bow's Unity v22 player uses little-endian objects without type trees.
const root = process.argv[2];
if (!root) throw Error("Pass the path to Fran Bow_Data");
interface Pointer {
  file: string;
  id: number;
}
const sprites = new Map<string, { sprite: string; width: number; height: number }>();
const records: { key: string; file: string; id: number; english: Pointer }[] = [];
function inspect(file: string) {
  const data = readFileSync(join(root, file));
  if (data.readInt32BE(8) !== 22 || data[16] !== 0) throw Error("Unknown Unity format in " + file);
  const base = Number(data.readBigInt64BE(32));
  let pos = 48;
  function zeroTerminated() {
    const end = data.indexOf(0, pos);
    if (end < 0) throw Error("Unterminated name in " + file);
    const result = data.toString("utf8", pos, end);
    pos = end + 1;
    return result;
  }
  function int() {
    pos += 4;
    return data.readInt32LE(pos - 4);
  }
  function long() {
    pos += 8;
    return Number(data.readBigInt64LE(pos - 8));
  }
  function align() {
    pos = Math.ceil(pos / 4) * 4;
  }
  function name() {
    const len = int();
    if (len < 0 || len > 500) throw Error("Unexpected name at " + file + " " + pos);
    const value = data.toString("utf8", pos, pos + len);
    pos += len;
    align();
    return value;
  }
  zeroTerminated();
  int();
  if (data[pos++] !== 0) throw Error("Unexpected type tree in " + file);
  const types = Array.from({ length: int() }, () => {
    const type = int();
    pos += 19 + (type === 114 ? 16 : 0);
    return type;
  });
  const rows = Array.from({ length: int() }, () => {
    align();
    return { id: long(), start: base + long(), size: int(), type: types[int()] };
  });
  for (let j = int(); j > 0; j--) {
    int();
    align();
    long();
  }
  const files = [
    file,
    ...Array.from({ length: int() }, () => {
      zeroTerminated();
      pos += 20;
      return zeroTerminated();
    }),
  ];
  for (const { start, size, type, id } of rows) {
    pos = start;
    if (type === 213) {
      const sprite = name();
      sprites.set(file + "/" + id, {
        sprite,
        width: data.readFloatLE(pos + 8),
        height: data.readFloatLE(pos + 12),
      });
    } else if (
      type === 114 &&
      data.subarray(start, start + size).includes("Brazilian Portuguese")
    ) {
      // Identify the six-language SpriteTranslation layout by its serialized fields.
      pos += 28;
      if (data.readInt32LE(pos) < 1 || data.readInt32LE(pos) > 500) continue;
      const key = name();
      if (int() !== 6 || data.readInt32LE(pos) !== 7 || name() !== "English") continue;
      const english = { file: files[int()], id: long() };
      if (data.readInt32LE(pos) !== 20 || name() !== "Brazilian Portuguese") continue;
      records.push({ key, file, id, english });
    }
  }
}
for (const file of readdirSync(root).filter((f) => f.endsWith(".assets"))) inspect(file);
const index = records
  .map(({ english, ...record }) => {
    const sprite = sprites.get(english.file + "/" + english.id);
    if (!sprite) throw Error("Missing sprite for " + record.key);
    return { ...record, ...sprite };
  })
  .sort((a, b) => a.key.localeCompare(b.key, "en"));
console.log(JSON.stringify(index, null, 2));
