import assert from "node:assert/strict";
import fs from "node:fs";
import { glyphOrder } from "./glyph-order.ts";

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
export function registerCatalogGlyphs(entries: Master, order: string[]): Master {
  const exact = new Set(order);
  const normalized = new Map<string, string>();
  for (const glyph of order) {
    const key = glyph.normalize("NFC");
    if (!normalized.has(key)) normalized.set(key, glyph);
  }
  for (const entry of Object.values(entries)) {
    entry[1] = entry[1].replace(/[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]+/gu, (glyph) => {
      if (exact.has(glyph)) return glyph;
      const key = glyph.normalize("NFC");
      const existing = normalized.get(key);
      if (existing) return existing;
      order.push(key);
      exact.add(key);
      normalized.set(key, key);
      return key;
    });
  }
  return entries;
}

export function catalog(order = glyphOrder()): Master {
  return registerCatalogGlyphs(
    readCatalog(
      fs.readFileSync("unavowed-contributions.csv", "utf8"),
      JSON.parse(fs.readFileSync("pointed.json", "utf8"))
    ),
    order
  );
}
