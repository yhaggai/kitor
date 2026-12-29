import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const input = readFileSync(0, "utf8").trim().split(/\r?\n/);
const inventory: { id: number; category: number; english: string }[] = JSON.parse(
  readFileSync("inventory.json", "utf8")
);
const rows: string[][] = parse(readFileSync("translation-catalog.csv"));
const byId = new Map(rows.slice(1).map((row) => [row[0], row]));
let edits = 0;
for (const line of input) {
  const [key, text, ...extra] = line.split("|");
  if (extra.length || !text || !/[א-ת]/.test(text)) throw Error(line);
  const matches = inventory.filter(
    (r) => key === String(r.id) || key === r.category + ":" + r.english
  );
  if (!matches.length) throw Error(key);
  for (const item of matches) {
    const value = text + (item.english.match(/\n+$/)?.[0] ?? "");
    const row = byId.get(String(item.id));
    if (!row || row[1] !== item.english || (row[2] && row[2] !== value))
      throw Error("Conflict at " + item.id);
    if (!row[2]) edits++;
    row[2] = value;
  }
}
const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
writeFileSync(
  "translation-catalog.csv",
  ["key,english,hebrew", ...rows.slice(1).map((row) => row.map(quote).join(",")), ""].join("\n")
);
console.log("Added", edits);
