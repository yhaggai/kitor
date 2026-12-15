import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { localizeOpening } from "./opening.ts";
import { remap } from "./remap.ts";

// Steam macOS build 25476221, standalone CLIB v30. Offsets are relative
// to the archive start. Keep the original data and redirect only TTF entries.
export function embedFont(source: string) {
  const archive = fs.readFileSync(source);
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== "1e58f35712671896946d6e8d874d96a1c32194ed0604e77244bc428f6c823227") {
    throw new Error("Expected clean Steam Shivah ac2game.dat from build 25476221");
  }
  const fontDirectory = path.resolve(import.meta.dirname, "../../sq6/he/fonts");
  const font = fs.readFileSync(path.join(fontDirectory, "NotoSansHebrew.ttf"));
  const quoteRanges = localizeOpening(archive, font);
  remap(font);
  const license = fs.readFileSync(path.join(fontDirectory, "OFL.txt"));
  const countOffset = archive.indexOf(0, 15) + 1;
  const count = archive.readUInt32LE(countOffset);
  let cursor = countOffset + 4;
  const slots = new Set<string>();
  for (let index = 0; index < count; index++) {
    const end = archive.indexOf(0, cursor);
    const name = archive.toString("ascii", cursor, end);
    cursor = end + 18;
    if (!/^agsfnt(3|[789]|1[012])\.ttf$/i.test(name)) continue;
    slots.add(name);
    archive.writeBigUInt64LE(BigInt(archive.length), end + 2);
    archive.writeBigUInt64LE(BigInt(font.length), end + 10);
  }
  if (slots.size !== 7) throw new Error("Missing Shivah TrueType font slots");
  return {
    quoteRanges,
    "ac2game.dat": Buffer.concat([archive, font]),
    "NotoSansHebrew-OFL.txt": license,
  };
}
