import { execFileSync } from "node:child_process";
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { join } from "node:path";

const [root, bank, ...ids] = process.argv.slice(2);
const index = readFileSync(join(root, "Resource", "RESOURCE.003"));
const file = openSync(join(root, "Dataa", "DATAACA" + Number(bank) + ".000"), "r");
const table = Buffer.alloc(48000);
if (readSync(file, table, 0, 48000, 0) !== 48000) throw Error("Short table");
const pcm: Buffer[] = [];
for (const id of ids) {
  const [stage, row] = id.split(".").map(Number);
  if (!/^\d+\.\d+$/.test(id) || stage >= 1021 || (stage === 0 && bank !== "0")) throw Error(id);
  const start = stage ? index.readUInt32LE(321 + 4 * stage) : 0x1135;
  const count = stage ? 100000 : 20000;
  const variants = stage ? 100 : 10;
  const cues = new Set<number>();
  for (let pos = start; pos < start + count; pos += 5) {
    const first = index.readUInt16LE(pos),
      delta = row - first;
    if (
      first >= (stage ? 500 : 1) &&
      delta >= 0 &&
      delta < Math.max(1, index[pos + 2]) &&
      index.readUInt16LE(pos + 3)
    ) {
      const slot = (pos - start) / 5;
      cues.add(index.readUInt16LE(pos + 3) + delta);
      console.error(
        id,
        "group",
        Math.floor(slot / variants),
        "variation",
        slot % variants,
        "continuation",
        delta
      );
    }
  }
  const valid = [...cues].filter(
    (c) =>
      c < 6000 &&
      table.readUInt32LE(c * 4) >= 48000 &&
      table.readUInt32LE(c * 4) + table.readUInt32LE(24000 + c * 4) <= fstatSync(file).size &&
      table.readUInt32LE(24000 + c * 4) > 0
  );
  if (valid.length !== 1) throw Error(id + " ambiguous cues " + valid.join(","));
  const cue = valid[0],
    offset = table.readUInt32LE(cue * 4),
    size = table.readUInt32LE(24000 + cue * 4);
  console.error(id, cue, size / 16000);
  const sample = Buffer.alloc(size);
  if (readSync(file, sample, 0, size, offset) !== size) throw Error(id);
  pcm.push(sample, Buffer.alloc(3200, 128));
}
closeSync(file);
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-f",
    "u8",
    "-ar",
    "16000",
    "-ac",
    "1",
    "-i",
    "pipe:0",
    "-c:a",
    "pcm_s16le",
    "local/review.wav",
  ],
  { input: Buffer.concat(pcm) }
);
