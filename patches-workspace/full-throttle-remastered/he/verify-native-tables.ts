import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readEntry, withArchive } from "./archive.ts";
import { applyEdits, type NativeEdit, records } from "./native-info.ts";

const [archive, overrides] = process.argv.slice(2);
if (!archive || !overrides) {
  throw new Error("Usage: bun verify-native-tables.ts FULL.DATA OVERRIDE_DIRECTORY");
}

withArchive(archive, (fd, entries) => {
  for (const kind of ["speech", "uitext"] as const) {
    const name = `localization/en.${kind}.info`;
    const entry = entries.get(name);
    if (!entry) throw new Error(`Missing archive entry ${name}`);
    const source = readEntry(fd, entry);
    const expected = readFileSync(join(overrides, name));
    const speech = kind === "speech";
    const original = [...records(source, speech)];
    const changed = [...records(expected, speech)];
    if (original.length !== changed.length) throw new Error(`Record count changed in ${name}`);
    const edits = new Map<number, NativeEdit>();
    for (const row of original) {
      const result = changed[row.index];
      if (!row.key.equals(result.key))
        throw new Error(`Record ID changed at ${name} row ${row.index}`);
      if (!row.text.equals(result.text)) {
        edits.set(row.index, { key: row.key, original: row.text, replacement: result.text });
      }
    }
    if (!applyEdits(source, speech, edits).equals(expected)) {
      throw new Error(`Unexpected binary changes in ${name}`);
    }
    console.log(`${name}: ${original.length} rows, ${edits.size} edits, exact binary match`);
  }
});
