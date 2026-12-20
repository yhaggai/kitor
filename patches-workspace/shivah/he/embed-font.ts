import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { localizeArtworkText } from "./artwork-text.ts";
import { designFont } from "./design-font.ts";
import { localizeOpening } from "./opening.ts";
import { localizeRavnetBanner } from "./ravnet.ts";
import { remap } from "./remap.ts";
import { localizeTextSprites } from "./text-sprites.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../sq6/he/patch.json", import.meta.url));

// Steam macOS build 25476221, standalone CLIB v30. Offsets are relative
// to the archive start. Keep the original data and redirect only TTF entries.
export function embedFont(source: string, custom = false) {
  const archive = fs.readFileSync(source);
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== "1e58f35712671896946d6e8d874d96a1c32194ed0604e77244bc428f6c823227") {
    throw new Error("Expected clean Steam Shivah ac2game.dat from build 25476221");
  }
  const fontDirectory = path.resolve(import.meta.dirname, "../../sq6/he/fonts");
  const font = fs.readFileSync(path.join(fontDirectory, "NotoSansHebrew.ttf"));
  let quoteRanges = custom ? [] : localizeOpening(archive, font);
  const chunks: Buffer[] = [];
  let appendOffset = archive.length;
  const latin = Buffer.from(font);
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
    const offset = Number(archive.readBigUInt64LE(end + 2));
    const size = Number(archive.readBigUInt64LE(end + 10));
    const slot = Number(name.match(/\d+/)?.[0]);
    const original = archive.subarray(offset, offset + size);
    if (custom && slot === 3) {
      const display = designFont(original, latin, slot, false);
      quoteRanges = [
        ...localizeOpening(archive, display, true),
        localizeRavnetBanner(archive, display),
        ...localizeTextSprites(archive, display),
        ...localizeArtworkText(archive, display),
      ].sort((a, b) => a.start - b.start);
    }
    const face = custom ? designFont(original, latin, slot, true) : font;
    archive.writeBigUInt64LE(BigInt(custom ? appendOffset : archive.length), end + 2);
    archive.writeBigUInt64LE(BigInt(face.length), end + 10);
    if (custom) {
      chunks.push(face);
      appendOffset += face.length;
    }
  }
  if (slots.size !== 7) throw new Error("Missing Shivah TrueType font slots");
  return {
    quoteRanges,
    "ac2game.dat": Buffer.concat([archive, ...(custom ? chunks : [font])]),
    "NotoSansHebrew-OFL.txt": license,
  };
}
