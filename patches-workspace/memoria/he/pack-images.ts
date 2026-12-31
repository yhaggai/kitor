import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [source, destination] = process.argv.slice(2);
assert(source && destination);
const mapping: Record<string, string> = JSON.parse(
  readFileSync(join(source, "images.json"), "utf8")
);
const files = readdirSync(source)
  .filter((name) => /^\d+\.png$/.test(name))
  .sort();
const ranges: Record<string, [number, number]> = {};
const blocks: Buffer[] = [];
let offset = 0;
for (const file of files) {
  const bytes: Buffer = readFileSync(join(source, file));
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  ranges[file.slice(0, -4)] = [offset, bytes.length];
  offset += bytes.length;
  blocks.push(bytes);
}
assert.deepEqual(new Set(Object.values(mapping)), new Set(Object.keys(ranges)));
const packed = Buffer.concat(blocks, offset);
mkdirSync(destination);
writeFileSync(join(destination, "images.bin"), packed);
writeFileSync(join(destination, "ranges.json"), JSON.stringify(ranges, Object.keys(ranges).sort()));
console.log(files.length, createHash("sha256").update(packed).digest("hex"));
