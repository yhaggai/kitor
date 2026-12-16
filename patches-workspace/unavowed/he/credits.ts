import assert from "node:assert/strict";
import fs from "node:fs";

// Names, handles and title have no Hebrew prose. Preserve the complete LTR
// row, including source punctuation, spacing and capitalization.
export const originalCredits: Record<string, string> = JSON.parse(
  fs.readFileSync("original-credits.json", "utf8")
);
export const creditNames = new Set(Object.values(originalCredits));

export function isCredit(id: string) {
  if (!id.startsWith("game28.dta.")) return false;
  const offset = Number(id.slice("game28.dta.".length));
  return offset >= 6008356 && offset <= 6011790;
}

export function checkCredits(rows: { id: string; english: string }[], translated: Set<string>) {
  const credits = rows.filter((row) => isCredit(row.id));
  const sources = new Map(credits.map((row) => [row.id, row.english]));
  for (const [id, name] of Object.entries(originalCredits)) {
    assert.equal(sources.get(id), name, id);
    assert(!translated.has(name), name);
  }
  for (const { id, english } of credits) {
    assert(translated.has(english) || creditNames.has(english), id);
  }
}
