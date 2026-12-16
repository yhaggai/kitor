import { readFileSync } from "node:fs";
import { join } from "node:path";
import configs from "../../../kitor/contribution-catalogs.json" with { type: "json" };

const config = configs.find((c) => c.id === "open-roads")!;
const pattern = new RegExp(config.tokens, "g");
// Compare token counts regardless of word order, like the desktop and Worker.
export const dialogueTokens = (s: string) => (s.match(pattern) ?? []).sort();
const csv = readFileSync(join(import.meta.dirname, "translation-catalog.csv"), "utf8");
const fields = /"((?:[^"]|"")*)"|([^,"\r\n]*)/y;
let at = 0;
function record() {
  const row: string[] = [];
  while (at < csv.length) {
    fields.lastIndex = at;
    const m = fields.exec(csv);
    if (!m) throw Error("Bad CSV at " + at);
    row.push(m[1] === undefined ? m[2] : m[1].replaceAll('""', '"'));
    at = fields.lastIndex;
    if (at === csv.length) break;
    const c = csv[at++];
    if (c === ",") continue;
    if (c === "\r" && csv[at] === "\n") at++;
    else if (c !== "\n") throw Error("Invalid CSV separator at " + at);
    break;
  }
  if (row.length !== 3) throw Error("Invalid CSV width");
  return row;
}
export function applyDialogue(merged: Record<string, Record<string, string>>, dir: string) {
  if (record().join(",") !== config.header.join(",")) throw Error("Wrong CSV header");
  const remaining = new Map<string, { table: string; id: string; en: string }>();
  for (const table of [
    "Helenshouse_explorable",
    "Carsequence1",
    "MobileHome",
    "Carsequence2",
    "Motelroom",
    "Carsequence3",
    "Houseboat",
    "TessReactions",
  ]) {
    const rows: { id: string; en: string }[] = JSON.parse(
      readFileSync(join(dir, table + ".json"), "utf8")
    );
    for (const { id, en } of rows) if (en) remaining.set(table + "/" + id, { table, id, en });
  }
  while (at < csv.length) {
    const [key, en, he] = record();
    const row = remaining.get(key);
    if (!row || en !== row.en || !he.trim())
      throw Error("Invalid source or missing translation " + key);
    const original = merged[row.table]?.[row.id];
    if (
      !original ||
      JSON.stringify(dialogueTokens(original)) !== JSON.stringify(dialogueTokens(he)) ||
      /[\u202a-\u202e\u2066-\u2069]/.test(he)
    )
      throw Error("Invalid dialogue tokens " + key);
    merged[row.table][row.id] = he;
    remaining.delete(key);
  }
  if (remaining.size) throw Error("Incomplete CSV " + remaining.keys().next().value);
}
