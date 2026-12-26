import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { stringify } from "csv-stringify/sync";
import iconv from "iconv-lite";

const archive = readFileSync(process.argv[2]);
const hash = createHash("sha256").update(archive).digest("hex");
if (hash !== "5738084d1d6626bcb575ad0bcff5e8ead9d981490497944dde86891a907b3b1b")
  throw Error("Expected Steam English RESOURCE.003, manifest 4586120946186974236");

let previousEnd = archive.readUInt32LE(321);
const records: { id: string; source: string; translation: string }[] = [];
const offsets = new Map<number, number>();
for (let stage = 0; stage < 0xff4 / 4; stage++) {
  const offset = archive.readUInt32LE(321 + stage * 4);
  if (offset >= 44411 && offset + 100003 <= archive.length) offsets.set(stage, offset);
}
for (const [stage, offset] of offsets) {
  // Unused slots contain stale values pointing into earlier blocks.
  if (offset !== previousEnd) continue;
  const counts = stage ? offset + 100000 : 0x1135 + 20000;
  const small = archive.readUInt8(counts);
  const large = archive.readUInt16LE(counts + 1);
  let cursor = stage ? counts + 3 : offset;
  previousEnd = cursor + small * 41 + large * 321;

  const section = stage ? "stage" + stage : "static0";
  for (const [kind, count, size, base] of [
    ["small", small, 41, 1],
    ["large", large, 321, stage ? 500 : 1],
  ] as const) {
    for (let index = 0; index < count; index++) {
      const id = section + "-" + kind + "." + (base + index);
      const row = Buffer.from(archive.subarray(cursor, cursor + size));
      if (row.length !== size) throw Error(id);
      for (let i = 0; i < size; i++) row[i] -= archive[i];
      const end = row.indexOf(0);
      const source = iconv.decode(row.subarray(0, end < 0 ? size : end), "cp850");
      if (source.trim()) records.push({ id, source, translation: "" });
      cursor += size;
    }
  }
}
if (previousEnd !== archive.length || records.length !== 5592)
  throw Error("Incomplete archive traversal");
const csv = stringify(records, { header: true, quoted: true, quoted_empty: true });
if (existsSync("dialogue.source.csv")) {
  if (readFileSync("dialogue.source.csv", "utf8") !== csv) throw Error("Source mismatch");
} else writeFileSync("dialogue.source.csv", csv, { flag: "wx" });
if (!existsSync("dialogue.csv")) writeFileSync("dialogue.csv", csv, { flag: "wx" });
console.log(previousEnd, archive.length, records.length);
