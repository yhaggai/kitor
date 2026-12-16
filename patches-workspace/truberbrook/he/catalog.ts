import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
export const uiKey = (text: string) =>
  "ui/" + createHash("sha256").update(text).digest("hex").slice(0, 20);
export function readCatalog() {
  const rows: string[][] = parse(readFileSync("translation-catalog.csv"));
  if (JSON.stringify(rows.shift()) !== JSON.stringify(["key", "english", "hebrew"]))
    throw Error("CSV header");
  const catalog = new Map<string, { english: string; hebrew: string }>();
  for (const [id, en, he] of rows) {
    if (!id || !en || !he || catalog.has(id) || !/[א-ת]/.test(he)) throw Error("Bad entry " + id);
    catalog.set(id, { english: en, hebrew: he });
  }
  return catalog;
}
export function translations(
  entries: { name: string; text: string; preview: string; kind: string }[],
  directions: Set<string>
) {
  const rows = readCatalog();
  const he: Record<string, string> = {},
    choices: Record<string, string> = {},
    labels: Record<string, string> = {};
  function take(key: string, en: string) {
    const row = rows.get(key);
    if (!row || row.english !== en) throw Error("Missing or stale row " + key);
    rows.delete(key);
    return row.hebrew;
  }
  for (const { name, text, preview, kind } of entries) {
    if (kind === "ui") {
      if (!Object.hasOwn(labels, text))
        labels[text] = ["", "       1967", "I"].includes(text) ? text : take(uiKey(text), text);
      continue;
    }
    if (directions.has(name) || /^e_04_wett_18_(MET|TAN)zahl/.test(name)) continue;
    if (text)
      he[name] =
        ["C3H8 ...", "..."].includes(text) &&
        ["e_03_eing_10_TAN816", "e_04_auss_05c_TAN1357b"].includes(name)
          ? text
          : take("speech/" + name, text);
    if (preview) choices[name] = preview === "0" ? preview : take("choice/" + name, preview);
  }
  if (rows.size) throw Error("Unexpected rows " + [...rows.keys()].slice(0, 5));
  return { he, choices, labels };
}
