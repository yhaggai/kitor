import assert from "node:assert/strict";
import fs from "node:fs";

type Master = Record<string, [string, string]>;
const quote = (value: string) =>
  /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;

// Keep IDs, English and ordering pinned to the reviewed JSON. Hebrew is
// edited in the registered CSV. Neither source nor translation spans rows.
export function readCatalog(csv: string, source: Master): Master {
  const rows = csv.split(/\r?\n/);
  if (rows.at(-1) === "") rows.pop();
  assert.equal(rows.shift(), "id,context,english,hebrew");
  const edits = new Map<string, string>();
  for (const row of rows) {
    const id = row.slice(0, row.indexOf(","));
    assert(Object.hasOwn(source, id) && !edits.has(id), id);
    const [en] = source[id];
    const prefix = [id, id.split(".")[0], en].map(quote).join(",") + ",";
    assert(row.startsWith(prefix), id + " changed context or source");
    const raw = row.slice(prefix.length);
    assert(/^(?:[^",\r\n]*|"(?:[^"\r\n]|"")*")$/u.test(raw), id);
    const he = raw.startsWith('"') ? raw.slice(1, -1).replaceAll('""', '"') : raw;
    assert(he.trim(), id);
    if (/\p{M}/u.test(source[id][1])) assert(/\p{M}/u.test(he), id + " missing niqqud");
    edits.set(id, he);
  }
  assert.equal(edits.size, Object.keys(source).length);
  return Object.fromEntries(Object.entries(source).map(([id, [en]]) => [id, [en, edits.get(id)!]]));
}
export function catalog(): Master {
  return readCatalog(
    fs.readFileSync("unavowed-contributions.csv", "utf8"),
    JSON.parse(fs.readFileSync("pointed.json", "utf8"))
  );
}
