import { readFileSync } from "node:fs";
import { load } from "unity-asset-reader";
import { makeFonts } from "./atlas.ts";
import { edition } from "./edition.ts";
import { layout } from "./rtl.ts";

const { dir, bundles, stage } = edition();

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { rewriteBundle, serialize } from "./unity.ts";

const file = bundles.language;
const raw = readFileSync(dir + file);
const rows: string[][] = parse(readFileSync("translation-catalog.csv"), { from_line: 2 });
mkdirSync(stage, { recursive: true });
const encode = makeFonts(
  dir,
  stage,
  [bundles.neat, bundles.messy],
  rows.map((r) => r[2]),
  rows.find((r) => r[0] === "_menu/options/language_name")![2]
);
const rendered = Object.fromEntries(
  rows
    .filter(([key]) => key.startsWith("_yarn/") || key.startsWith("_character/"))
    .map(([key, , hebrew]) => [key, layout(key, hebrew, encode)])
);
writeFileSync(stage + "rendered.json", JSON.stringify(rendered));
const edits = new Map(rows.map(([k, e, h]) => [k, { e, h }]));
assert.equal(edits.size, rows.length);
for (const a of load(raw).assets()) {
  if (a.type !== "MonoBehaviour") continue;
  const tree = a.reader.readTypeTree();
  if (!tree.mSource) continue;
  const s = tree.mSource as unknown as {
    mLanguages: { Name: string; Code: string }[];
    mTerms: { Term: string; Flags: Uint8Array; Languages: string[]; Languages_Touch: string[] }[];
  };
  s.mLanguages.push({ ...s.mLanguages[0], Name: "עברית", Code: "qhe" });
  for (const t of s.mTerms) {
    t.Flags = Uint8Array.from([...t.Flags, 0]);
    const edit = edits.get(t.Term);
    if (edit) {
      assert.equal(edit.e, t.Languages[0]);
      const tokens = (v: string) => v.match(/<[^>]*>|\[.*?\]|^(?:d|super): |\d+|\n/g);
      assert.deepEqual(tokens(edit.e), tokens(edit.h));
      edits.delete(t.Term);
    }
    t.Languages.push(
      edit
        ? layout(t.Term, edit.h, encode)
        : t.Term === "_font/acknowledge"
          ? "FrogDetectiveNeat default"
          : t.Term.endsWith("_object_toggle") || t.Term === "_menu/ep2_sub_title_object"
            ? t.Languages[2]
            : t.Languages[0]
    );
    if (t.Languages_Touch?.length) t.Languages_Touch.push(t.Languages_Touch[0]);
  }
  assert.equal(edits.size, 0);
  const out = rewriteBundle(raw, new Map([[a.pathId, serialize(a.reader, tree)]]));
  const asset = [...load(out).assets()].find((b) => b.pathId === a.pathId)!;
  assert.deepEqual(asset.reader.readTypeTree(), tree);
  mkdirSync(stage, { recursive: true });
  writeFileSync(stage + file, out);
  console.log(rows.length, "verified");
}
