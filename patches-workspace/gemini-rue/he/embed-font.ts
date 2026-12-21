import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { remap } from "./legacy-hebrew.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../sq6/he/patch.json", import.meta.url));

// Steam macOS build 26213509, standalone CLIB v30. Offsets are relative
// to the archive start. Keep the original data and redirect only TTF entries.
export function embedFont(source: string) {
  const archive = fs.readFileSync(source);
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== "9e10332342def9c92a6808739426439b6c9378acc77d933abc17987c0b7fe404") {
    throw new Error("Expected clean Steam Gemini Rue ac2game.dat from build 26213509");
  }
  const fontDirectory = path.resolve(import.meta.dirname, "../../sq6/he/fonts");
  const font = fs.readFileSync(path.join(fontDirectory, "NotoSansHebrew.ttf"));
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
    if (!/^agsfnt[3-6]\.ttf$/i.test(name)) continue;
    slots.add(name);
    archive.writeBigUInt64LE(BigInt(archive.length), end + 2);
    archive.writeBigUInt64LE(BigInt(font.length), end + 10);
  }
  if (slots.size !== 4) throw new Error("Missing Gemini Rue TrueType font slots");
  return { "ac2game.dat": Buffer.concat([archive, font]), "NotoSansHebrew-OFL.txt": license };
}
