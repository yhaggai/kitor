import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

export const root = import.meta.dir;
export type Row = { key: string; english: string; hebrew: string; context: string };

// Unity TSV cells and individual ASS events cannot span physical lines.
export function readCatalog(path = join(root, "translation-catalog.csv")): Row[] {
  const [header, ...lines] = readFileSync(path, "utf8").replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
  assert.equal(header, "key,english,hebrew,context");
  const keys = new Set<string>();
  return lines.map((line, i) => {
    const cell = /(?:"((?:[^"]|"")*)"|([^",]*)),/y;
    const fields = Array.from({ length: 4 }, () => {
      const match = cell.exec(line + ",");
      assert(match, "Invalid CSV row " + (i + 2));
      return match[1]?.replaceAll('""', '"') ?? match[2];
    });
    const [key, english, hebrew, context] = fields;
    assert.equal(cell.lastIndex, line.length + 1, key);
    assert(/^(?:[1-9]\d*|commentary-\d+\.\d+|static-[1-9]\d*)$/.test(key) && !keys.has(key), key);
    keys.add(key);
    assert(english.trim() && hebrew.trim() && !/[\t\r\n\0]/.test(hebrew), key);
    assert(/[א-ת]/.test(hebrew) && /[\u05b0-\u05c7]/.test(hebrew), key);
    return { key, english, hebrew, context };
  });
}
