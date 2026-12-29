import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { gameText } from "./display.mts";

const game = process.argv[2];
if (!game) throw Error("Pass the Fran Bow game directory");
const bytes = readFileSync(join(game, "Fran Bow_Data", "resources.assets"));
if (
  createHash("sha256").update(bytes).digest("hex") !==
  "8c6e9e627222760e55c01f635c555ad7151d53aa597ec08fd5918a7309792621"
)
  throw Error("Expected clean Steam build 11189293");
// Unity SpeechManager, pinned to the verified build above.
let offset = 8039660;
function int() {
  const value = bytes.readInt32LE(offset);
  offset += 4;
  return value;
}
function string() {
  const size = int();
  const value = bytes.toString("utf8", offset, offset + size);
  offset += (size + 3) & ~3;
  return value;
}
const count = int();
const rows = Array.from({ length: count }, () => {
  const type = int(),
    id = int(),
    scene = string(),
    speaker = string(),
    original = string(),
    context = string(),
    category = int();
  if (int() !== 6) throw Error("Unexpected language count at " + id);
  const translations = Array.from({ length: 6 }, string);
  offset += 36;
  return { id, type, scene, speaker, context, category, english: translations[5] || original };
});
if (offset !== 11901440 || new Set(rows.map((row) => row.id)).size !== 9040)
  throw Error("Unexpected table layout");
writeFileSync("inventory.json", JSON.stringify(rows, null, 2));
const catalog: string[][] = parse(readFileSync("translation-catalog.csv"), { bom: true });
if (catalog.shift()?.join(",") !== "key,english,hebrew") throw Error("Unexpected catalog columns");
const source = new Map(rows.map((row) => [String(row.id), row.english]));
const lines = ["id|Hebrew"];
let translated = 0;
for (const record of catalog) {
  const [key, english, hebrew] = record;
  if (record.length !== 3 || source.get(key) !== english || !source.delete(key)) {
    throw Error("Unknown, duplicate or stale row " + key);
  }
  const text = hebrew ? gameText(hebrew) : english;
  if (text.includes("|") || text.includes("{{{$$}}}") || text.includes("[break]")) {
    throw Error("Reserved runtime delimiter in " + key);
  }
  if (hebrew) translated++;
  lines.push(key + "|" + text.replace(/\r\n?|\n/g, "[break]"));
}
if (source.size) throw Error("Missing rows: " + source.size);
writeFileSync("Hebrew.txt", lines.join("\n") + "\n");
console.log({ count, translated, fallback: count - translated });
const animationKeys = new Set(
  rows.filter((r) => r.context === "From: cyclefranimations").map((r) => r.english)
);
const localized = new Set(catalog.filter((r) => r[2]).map((r) => Number(r[0])));
const retained = {
  empty: [] as number[],
  punctuation: [] as number[],
  marker: [] as number[],
  animation: [] as number[],
  puzzleCode: [] as number[],
};
const pending: number[] = [];
for (const r of rows) {
  const reason = !r.english
    ? "empty"
    : r.english.trim() === "..."
      ? "punctuation"
      : r.english === "***This is the bool for turning in wizzHat***" ||
          r.english === "dont translate!!!" ||
          r.english.endsWith("_dontTranslate")
        ? "marker"
        : r.category === 9 && animationKeys.has(r.english)
          ? "animation"
          : r.scene === "chemroom" && /^(PL33|2PF|9JM|A18|N166|R15)\.$/.test(r.english)
            ? "puzzleCode"
            : null;
  if (reason) {
    if (localized.has(r.id)) throw Error("Expected unchanged " + reason + " at " + r.id);
    retained[reason].push(r.id);
  } else if (!localized.has(r.id)) pending.push(r.id);
}
const unchanged = Object.values(retained).flat().length;
if (unchanged + translated + pending.length !== count)
  throw Error("Incomplete coverage accounting");
writeFileSync(
  "coverage.json",
  JSON.stringify({ count, translated, unchanged, retained, pending }, null, 2) + "\n"
);
console.log({ unchanged, pending: pending.length });
