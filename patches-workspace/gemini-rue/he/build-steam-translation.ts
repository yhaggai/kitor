import fs from "node:fs";
import path from "node:path";
import { embedFont } from "./embed-font.ts";
import { encode } from "./legacy-hebrew.ts";

const [upstreamPath, stockTranslationPath, outputDirectory, gameArchive] = process.argv.slice(2);
if (!outputDirectory) {
  throw new Error(
    "Usage: node build-steam-translation.ts Hebrew.tra StockSteam.tra output-directory [ac2game.dat]"
  );
}

function readTranslation(file: string) {
  const bytes = fs.readFileSync(file);
  if (
    bytes.length < 27 ||
    bytes.subarray(0, 15).toString() !== "AGSTranslation\0" ||
    bytes.readInt32LE(15) !== 2
  ) {
    throw new Error(`Expected an AGS translation with a game identity block: ${file}`);
  }
  const identityEnd = 23 + bytes.readUInt32LE(19);
  if (identityEnd < 27 || identityEnd + 4 > bytes.length || bytes.readInt32LE(identityEnd) !== 1) {
    throw new Error(`Expected a translation dictionary after the identity block: ${file}`);
  }
  return { bytes, identityEnd };
}

const catalog: { english: string; hebrew: string }[] = JSON.parse(
  fs.readFileSync(new URL("./translations.json", import.meta.url), "utf8")
);
const upstream = readTranslation(upstreamPath);
const stock = readTranslation(stockTranslationPath);
// AGS 3.6.1 stores encrypted strings without the trailing encrypted NUL.
function int32(value: number) {
  const bytes = Buffer.alloc(4);
  bytes.writeInt32LE(value);
  return bytes;
}
const key = Buffer.from("Avis Durgan");
const { bytes, identityEnd } = upstream;
let cursor = identityEnd + 8;
const end = cursor + bytes.readUInt32LE(identityEnd + 4);
const strings: Buffer[] = [];
while (cursor < end) {
  const size = bytes.readUInt32LE(cursor);
  cursor += 4;
  if (!size || cursor + size > end || bytes[cursor + size - 1] !== key[(size - 1) % key.length]) {
    throw new Error("Invalid Hebrew dictionary terminator");
  }
  let value = bytes.subarray(cursor, cursor + size - 1);
  const row = catalog[Math.floor(strings.length / 4)];
  if (row) {
    const text = Buffer.from(value.map((byte, i) => byte - key[i % key.length])).toString("utf8");
    if (strings.length % 4 === 0) {
      if (row.english !== text) throw Error("Source dictionary order changed");
    } else {
      const translated = gameArchive ? encode(row.hebrew) : Buffer.from(row.hebrew);
      value = Buffer.from(translated.map((byte, i) => byte + key[i % key.length]));
    }
  } else if (value.length) {
    throw Error("Missing translation row");
  }
  strings.push(int32(value.length), value);
  cursor += size;
}
if (strings.length !== (catalog.length + 1) * 4) throw Error("Dictionary length mismatch");
const dictionary = Buffer.concat(strings);
if (bytes.readInt32LE(end) !== 3 || bytes.readInt32LE(end + 4) !== 16) {
  throw new Error("Unexpected translation options");
}
const translation = Buffer.concat([
  stock.bytes.subarray(0, stock.identityEnd),
  int32(1),
  int32(dictionary.length),
  dictionary,
  int32(3),
  int32(12),
  bytes.subarray(end + 8, end + 20),
  gameArchive ? int32(-1) : bytes.subarray(end + 24),
]);
const outputs = { "Hebrew.tra": translation };
if (gameArchive) Object.assign(outputs, embedFont(gameArchive));
fs.mkdirSync(outputDirectory, { recursive: true });
const created: string[] = [];
try {
  for (const [name, data] of Object.entries(outputs)) {
    const file = path.join(outputDirectory, name);
    const fd = fs.openSync(file, "wx");
    created.push(file);
    try {
      fs.writeFileSync(fd, data);
    } finally {
      fs.closeSync(fd);
    }
  }
} catch (error) {
  for (const file of created) fs.unlinkSync(file);
  throw error;
}
