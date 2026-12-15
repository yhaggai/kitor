import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output)
  throw new Error("Pass the original resources.assets and the JSON output path.");
const bytes = readFileSync(input);
const expected = "0c5d792f1ba146d4eae7d1224455ef28885cb11dea4aeb12cc2fb371d15f6402";
const digest = createHash("sha256").update(bytes).digest("hex");
const windows = "d1f7293ce3e64d5b2c323a391eca0b3444a8f1135890198017426fffbd70002f";
if (digest !== expected && digest !== windows) {
  throw new Error("The Speech Manager layout is specific to Steam build 4197939.");
}
const decoder = new TextDecoder("utf-8", { fatal: true });
let cursor = digest === windows ? 0x1bb8d8 : 0x1d2018;

function integer() {
  const number = bytes.readInt32LE(cursor);
  cursor += 4;
  return number;
}

function string() {
  const length = integer();
  if (length < 0 || cursor + length > bytes.length) throw new Error("Invalid serialized string");
  const value = decoder.decode(bytes.subarray(cursor, cursor + length));
  cursor = Math.ceil((cursor + length) / 4) * 4;
  return value;
}

function count(maximum: number) {
  const value = integer();
  if (value < 0 || value > maximum)
    throw new Error(`Invalid array length at ${cursor - 4}: ${value}`);
  return value;
}

const rowCount = count(10000);
const rows = [];
const ids = new Set<number>();
for (let index = 0; index < rowCount; index++) {
  const isPlayer = Boolean(integer());
  const id = integer();
  if (id < 0 || ids.has(id)) throw new Error(`Invalid or duplicate ID ${id} at row ${index}`);
  ids.add(id);
  const scene = string();
  const speaker = string();
  const english = string();
  const description = string();
  const textType = integer();
  const translationCount = count(32);
  for (let variant = 0; variant < translationCount; variant++) string();
  cursor += 24; // Default audio and lip-sync asset references.
  const audioCount = count(32);
  cursor += 12 * audioCount;
  const lipSyncCount = count(32);
  cursor += 12 * lipSyncCount;
  const tag = integer();
  rows.push({ id, scene, speaker, isPlayer, textType, description, english, tag });
}
// Confirm anchors spread across the table so an alignment error cannot silently shift IDs.
const byId = new Map(rows.map((row) => [row.id, row.english]));
for (const [id, expectedText] of [
  [4794, "CONTINUE"],
  [3252, "Welcome to my game."],
  [2926, "Misfortune! Watch your language!"],
  [4469, "Ready for a new game?"],
] as const) {
  if (byId.get(id) !== expectedText) throw new Error(`Unexpected English string for ID ${id}`);
}
writeFileSync(output, JSON.stringify(rows, null, 2) + "\n");
console.log(`Extracted ${rows.length} unique lines`);
