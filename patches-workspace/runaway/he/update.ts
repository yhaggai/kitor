import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";

type Row = { id: string; source: string; translation: string };
const dialogue = process.argv.includes("--dialogue");
const file = dialogue ? "dialogue.csv" : "catalog.csv";
const rows: Row[] = parse(readFileSync(file), { columns: true });
const changes = new Map<string, string>(
  Object.entries(JSON.parse(readFileSync(process.argv[2], "utf8")))
);
const tokens = (s: string) =>
  ((dialogue ? s.replaceAll("%", "") : s).match(/%[duis]|[@#]|\n/g) ?? []).join("|");
for (const row of rows) {
  const value = changes.get(row.id);
  if (value === undefined) continue;
  if (
    tokens(value) !== tokens(row.source) ||
    !value ||
    (row.translation && !process.argv.includes("--revise"))
  )
    throw Error(row.id);
  row.translation = value;
  changes.delete(row.id);
}
if (changes.size) throw Error([...changes.keys()].join(", "));
const csv = "id,source,translation\n" + stringify(rows, { quoted: true, quoted_empty: true });
if (JSON.stringify(parse(csv, { columns: true })) !== JSON.stringify(rows))
  throw Error("CSV mismatch");
writeFileSync(file + ".tmp", csv, { flag: "wx" });
renameSync(file + ".tmp", file);
console.log(rows.filter((row) => row.translation).length, rows.length);
