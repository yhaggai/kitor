import { readFileSync } from "node:fs";
import { records } from "./native-info.ts";
import {
  asciiLower,
  type CandidateRow,
  decodeClassicHebrew,
  uniqueAppend,
  writeCandidates,
} from "./recovery-csv.ts";

function* children(data: Buffer, start: number, end: number) {
  for (let offset = start; offset < end; ) {
    if (end - offset < 8) throw new Error(`Truncated SCUMM chunk at ${offset}`);
    const tag = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32BE(offset + 4);
    if (size < 8 || offset + size > end) throw new Error(`Invalid SCUMM chunk ${tag} at ${offset}`);
    yield { tag, start: offset + 8, end: offset + size };
    offset += size;
  }
}

function objectLabels(data: Buffer): Map<string, Set<string>> {
  if (data.toString("ascii", 0, 4) !== "LECF" || data.readUInt32BE(4) !== data.length) {
    throw new Error("Expected a complete Full Throttle LECF archive");
  }
  const blocks = children(data, 8, data.length);
  const offsets = blocks.next().value;
  if (
    !offsets ||
    offsets.tag !== "LOFF" ||
    offsets.end - offsets.start !== 1 + data[offsets.start] * 5
  ) {
    throw new Error("Invalid room offset table");
  }
  const rooms = new Map<number, number>();
  for (let cursor = offsets.start + 1; cursor < offsets.end; cursor += 5) {
    rooms.set(data.readUInt32LE(cursor + 1), data[cursor]);
  }
  const labels = new Map<string, Set<string>>();
  for (const block of blocks) {
    if (block.tag !== "LFLF") continue;
    const room = rooms.get(block.start);
    if (room === undefined) throw new Error(`Unindexed SCUMM room at ${block.start}`);
    for (const chunk of children(data, block.start, block.end)) {
      if (chunk.tag !== "ROOM") continue;
      for (const object of children(data, chunk.start, chunk.end)) {
        if (object.tag !== "OBCD") continue;
        const fields = new Map(
          [...children(data, object.start, object.end)].map(({ tag, start, end }) => [
            tag,
            data.subarray(start, end),
          ])
        );
        const header = fields.get("CDHD");
        const name = fields.get("OBNA")?.toString("latin1").split("\0", 1)[0];
        if (header && name) uniqueAppend(labels, `${room}:${header.readUInt16LE(0)}`, name);
      }
      break;
    }
  }
  return labels;
}

const [englishPath, hebrewPath, nativePath, output] = process.argv.slice(2);
if (!output)
  throw new Error("Usage: bun recover-ui.ts ENGLISH_CLASSIC HEBREW_CLASSIC NATIVE_UI OUTPUT");
const english = objectLabels(readFileSync(englishPath));
const hebrew = objectLabels(readFileSync(hebrewPath));
const choices = new Map<string, Set<string>>();
for (const [key, labels] of english) {
  const localized = hebrew.get(key);
  if (labels.size !== 1 || localized?.size !== 1) continue;
  const text = [...localized][0];
  if (/[\xe0-\xfa]/.test(text))
    uniqueAppend(choices, asciiLower([...labels][0]), decodeClassicHebrew(text));
}

writeCandidates(
  output,
  [...records(readFileSync(nativePath), false)].flatMap<CandidateRow>(({ index, key, text }) => {
    const id = key.toString("latin1");
    const source = text.toString("latin1");
    const normalized = asciiLower(source);
    if (asciiLower(id) !== normalized) return [];
    const alternatives = choices.get(normalized);
    if (!alternatives?.size) return [];
    return alternatives.size === 1
      ? [[index, id, source, [...alternatives][0], "matched"]]
      : [[index, id, source, "", "ambiguous"]];
  })
);
