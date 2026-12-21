import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const read = (p: string) => readFileSync(import.meta.dirname + "/../" + p, "utf8");
const csv = (raw: string): string[][] => parse(raw, { bom: true });
const [, ...rows] = csv(read("catalog.csv"));
const source: { path: (number | string)[]; en: string }[] = JSON.parse(read("source.json"));
const nfd = (s: string) => s.normalize("NFD");
const glyph = new Map(
  Object.entries<number>(JSON.parse(read("niqqud-glyphs.json"))).map(([k, v]) => [nfd(k), v])
);
const { advances: a, bubble_width_limit: limit } = JSON.parse(read("dialogue-font-advances.json"));

import { createRequire } from "node:module";

const bidi = createRequire(import.meta.url)("bidi-js")();
type Unit = { base: string; display: string; bold: boolean; advance: number };
function render(raw: string, table: string) {
  const text = raw
    .replace(/[׳‘’]/g, "'")
    .replace(/[״“”„]/g, '"')
    .replace(/[־–—]/g, "-")
    .replaceAll("…", "...");
  if (!/[א-ת]/.test(text)) return text;
  const dialogue = table.startsWith("dialogue_");
  const width = dialogue ? limit : /^(chapter_recap|journal_)/.test(table) ? 52 : 46;
  let bold = false;
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const units: Unit[] = [];
    for (const [u] of paragraph.matchAll(/<[^>]+>|[א-ת]\p{M}*|./gu)) {
      if (u === "<bold>") {
        assert(!bold);
        bold = true;
        continue;
      }
      if (u === "</>") {
        assert(bold);
        bold = false;
        continue;
      }
      const base = u === "<Eng>" ? "\ue000" : u[0],
        cp = glyph.get(nfd(u));
      units.push({
        base,
        display: cp ? String.fromCodePoint(cp) : u,
        bold,
        advance: dialogue ? (a[cp ?? -1] ?? a[base.charCodeAt(0)]) : 1,
      });
    }
    const emit = (line: Unit[]) => {
      const str = line.map((u) => u.base).join("");
      const levels = bidi.getEmbeddingLevels(str, "rtl"),
        idx: number[] = bidi.getReorderedIndices(str, levels);
      assert.deepEqual(
        [...idx].sort((x, y) => x - y),
        line.map((_, i) => i)
      );
      let active = false,
        out = "",
        bases = "";
      for (const j of idx) {
        const u = line[j],
          ch = levels.levels[j] % 2 ? bidi.getMirroredCharacter(u.base) || u.base : u.base;
        bases += ch;
        if (active !== u.bold) {
          out += active ? "</>" : "<bold>";
          active = u.bold;
        }
        out += u.display === u.base ? ch : u.display;
      }
      assert.equal(bases, bidi.getReorderedString(str, levels));
      lines.push((out + (active ? "</>" : "")).trimEnd());
    };
    let line: Unit[] = [],
      size = 0;
    for (const m of units
      .map((u) => u.base)
      .join("")
      .matchAll(/\s+|\S+/g)) {
      const part = units.slice(m.index, m.index + m[0].length),
        w = part.reduce((acc, u) => acc + u.advance, 0);
      if (line.length && size + w > width && (!dialogue || m[0].trim())) {
        if (dialogue) while (line.at(-1)?.base === " ") line.pop();
        emit(line);
        line = [];
        size = 0;
      }
      line.push(...part);
      size += w;
    }
    emit(line);
  }
  assert(!bold);
  return lines.join(dialogue ? "<br>" : "\n");
}
assert.equal(rows.length, 4692);
assert.equal(source.length, rows.length);
export const lines = source.map(({ path, en }, i) => {
  const row = rows[i];
  assert.equal(row[0], JSON.stringify(path));
  assert.equal(row[5], en);
  assert(row[7]);
  const display = render(row[7], String(path[0]));
  assert(!/[\p{M}\uFFFD]/u.test(display), String(i));
  assert.equal(display.match(/<bold>/g)?.length, display.match(/<\/>/g)?.length);
  assert.deepEqual(display.match(/<Eng>/g), row[7].match(/<Eng>/g));
  assert.deepEqual(display.match(/\d+/g)?.sort(), row[7].match(/\d+/g)?.sort());
  return { path, en, display };
});
