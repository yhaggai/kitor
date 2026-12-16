import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { dialogueTokens } from "./dialogue-catalog.ts";

const game = process.env.OPEN_ROADS_GAME;
const preview = join(import.meta.dirname, "preview/dialogue/open-roads/he/preview");
type Entry = { table: string; id: string; en: string; visual: string };

function tableRows(data: Buffer, table: string) {
  const start = data.indexOf(`I2_${table}`);
  assert.ok(start >= 4, table);
  let p = ((start + table.length + 6) & ~3) + 12;
  function integer() {
    const result = data.readUInt32LE(p);
    p += 4;
    return result;
  }
  function field() {
    const size = integer();
    const value = data.toString("utf8", p, p + size);
    p = (p + size + 3) & ~3;
    return value;
  }
  return Array.from({ length: integer() }, () => {
    const id = field();
    const kind = integer();
    assert.equal(integer(), 14, id);
    const en = field();
    const other = Array.from({ length: 13 }, field);
    return { id, kind, en, other, notes: field(), flags: integer() };
  });
}

test(
  "Open Roads staged I2 tables preserve IDs, metadata and non-target languages",
  { skip: !game && "set OPEN_ROADS_GAME and stage the patch first" },
  () => {
    const asset = "OpenRoads_Data/resources.assets";
    assert.ok(game);
    const original = readFileSync(join(game, asset));
    const built = readFileSync(join(preview, "overlay", asset));
    const entries: Entry[] = JSON.parse(readFileSync(join(preview, "report.json"), "utf8"));
    const pending = new Map(entries.map((e) => [`${e.table}/${e.id}`, e]));
    assert.equal(pending.size, entries.length);
    const dialogue = [
      "Helenshouse_explorable",
      "Carsequence1",
      "Carsequence2",
      "Carsequence3",
      "MobileHome",
      "Motelroom",
      "Houseboat",
      "TessReactions",
    ];
    const tables = new Set([
      ...dialogue,
      "MenuTexts",
      "CharacterNames",
      ...entries.map((e) => e.table),
    ]);
    let translated = 0;
    for (const table of tables) {
      const source = tableRows(original, table);
      const patched = tableRows(built, table);
      assert.equal(patched.length, source.length, table);
      for (const [index, row] of source.entries()) {
        const key = `${table}/${row.id}`;
        const entry = pending.get(key);
        if (row.en && dialogue.includes(table)) {
          assert.ok(entry?.visual.trim(), key);
          translated++;
        }
        if (entry) assert.equal(entry.en, row.en, key);
        assert.deepEqual(patched[index], { ...row, en: entry?.visual ?? row.en }, key);
        pending.delete(key);
      }
    }
    assert.equal(translated, 2912);
    assert.equal(pending.size, 0);
  }
);

test("Carsequence1/39y23 accepts reordered years but protects values and multiplicity", () => {
  const original = dialogueTokens("זֶה הָיָה בִּשְׁנוֹת הַ־60. נִדְמֶה לִי שֶׁבַּקַּיִץ שֶׁל 68׳.");
  assert.deepEqual(original, ["60", "68"]);
  assert.deepEqual(dialogueTokens("בַּקַּיִץ שֶׁל 68׳, בִּשְׁנוֹת הַ־60."), original);
  for (const invalid of ["68", "68 61", "68 60 60"])
    assert.notDeepEqual(dialogueTokens(invalid), original);
});
