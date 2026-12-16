import { strict as assert } from "node:assert";
import { rewriteBundle, serialize } from "./unity.ts";
import { isArabicTable, tables } from "./unity_extract.ts";

const arabic = /[\u0600-\u06ff\u0750-\u077f\u0870-\u089f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u;
// The shipped English database has no text for these obsolete Arabic keys.
export const legacyText: Record<string, string> = {
  "Dialogue Text/0x01000007000151C6": 'הנשק נרתע אל כתפו. הוא מסתובב שמאלה ואומר: "תהרוג אותו".',
  "Dialogue Text/0x0100000D0000146C": 'זרוק עליו את הנשק: "תמות!"',
  "Dialogue Text/0x0100007100000218":
    "רשרוש הניילון נשמע היטב כשהסגן [קיטסוראגי] מחפש משהו בכיסי המעיל הכתום הנפוח שלו.",
  "Type/Object ID": "HEBREW",
};
export function lockitBundle(
  source: Buffer,
  translations: Record<string, string>,
  fallback: Record<string, string>
) {
  const changes = new Map<bigint, Buffer>();
  const pending = new Set(Object.keys(translations));
  for (const { reader, tree, name, terms } of tables(source)) {
    if (!isArabicTable(name)) continue;
    for (const { Term: key, Languages } of terms) {
      if (Object.hasOwn(translations, key)) {
        Languages[0] = translations[key];
        pending.delete(key);
      } else if (Object.hasOwn(fallback, key)) Languages[0] = fallback[key];
      else if (arabic.test(Languages[0])) {
        assert(Object.hasOwn(legacyText, key), `Unmapped Arabic text in ${key}`);
        Languages[0] = legacyText[key];
      }
    }
    changes.set(reader.pathId, serialize(reader, tree));
  }
  assert.equal(pending.size, 0, "Translated keys missing in platform source");
  const output = rewriteBundle(source, changes);
  const remaining = new Set(Object.keys(translations));
  for (const { terms } of tables(output)) {
    for (const { Term: key, TermType, Languages, Languages_Touch } of terms) {
      if (TermType === 0)
        assert(
          ![Languages[0], ...Languages_Touch].some((v) => arabic.test(v)),
          `Arabic remains in ${key}`
        );
      if (Object.hasOwn(translations, key)) {
        assert.equal(Languages[0], translations[key], key);
        remaining.delete(key);
      }
    }
  }
  assert.equal(remaining.size, 0);
  return output;
}
