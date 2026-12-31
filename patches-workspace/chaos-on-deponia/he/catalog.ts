import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "csv-parse/sync";

export const catalogPath = fileURLToPath(new URL("./translation-catalog.csv", import.meta.url));
const tokens = (s: string) =>
  JSON.stringify(s.match(/<[^>]*>|\{[^}]*\}|%[sdif]|\d+|[\r\n\t]/g) ?? []);

export function loadCatalog(path = catalogPath) {
  const rows: string[][] = parse(readFileSync(path), { bom: true });
  if (rows.shift()?.join(",") !== "key,english,hebrew") throw Error("CSV header");
  const seen = new Set<string>();
  return rows.map(([id, en, he]) => {
    if (!id || !en || !he || seen.has(id) || !/[א-ת]/.test(he) || tokens(en) !== tokens(he))
      throw Error("Invalid row " + id);
    seen.add(id);
    return [id, en, he] as const;
  });
}

export function catalog(path: string, source: string) {
  const rows = loadCatalog(path);
  const index = new Map<string, [number, string]>();
  const input = readFileSync(source, "utf8");
  if (!input.endsWith("done\ttrue\t\n")) throw Error("Incomplete export");
  for (const row of input.split("\n")) {
    const [kind, i, id, , lang, text] = row.split("\t");
    if (kind !== "T" || lang !== "1" || !id || text === undefined) continue;
    if (index.has(id)) throw Error("Duplicate ID " + id);
    index.set(id, [
      Number(i),
      text.replace(/\\([\\nrt])/g, (_, c: string) => ({ n: "\n", r: "\r", t: "\t" })[c] ?? c),
    ]);
  }
  const result = rows.map(([id, en, he]) => {
    const found = index.get(id);
    if (!found || found[1] !== en) throw Error("Source mismatch " + id);
    return [found[0], Number(id), en, he];
  });
  console.error(
    index.size,
    "English IDs,",
    result.length,
    "mapped",
    createHash("sha256").update(JSON.stringify(result)).digest("hex")
  );
  return result;
}
