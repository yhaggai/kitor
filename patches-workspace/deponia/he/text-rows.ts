import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { selective } from "./niqqud.ts";

const read = (path: string) => readFileSync(join(import.meta.dirname, path), "utf8");
const quote = (s: string) =>
  JSON.stringify(s).replace(
    /\\u([0-9a-f]{4})/g,
    (_, hex) => "\\" + String(parseInt(hex, 16)).padStart(3, "0")
  );

// The original hook records anchors and the key into matched.tsv for each ID.
// Consume that information at build time. Only the two illustrations stay images.
export function textHook() {
  const rows: string[][] = parse(read("translation-catalog.csv"), { from_line: 2 });
  const catalog = new Map(rows.map(([id, en, he]) => [id, { en, he }]));
  const styles = new Map(
    read("matched.tsv")
      .trimEnd()
      .split("\n")
      .map((row) => {
        const [hash, color, width] = row.split("\t");
        assert(color && width && hash);
        return [hash, [color === "white" ? 0xffffff : parseInt(color.slice(1), 16), Number(width)]];
      })
  );
  let count = 0;
  const result = read("hook.lua")
    .replace(
      /^\[(\d+)\]=\{"kitor-he\/(\w+)\.png",\d+,\d+,(true|false)\}/gm,
      (_, id: string, hash: string, anchor: string) => {
        const row = catalog.get(id);
        const style = styles.get(hash);
        assert(row?.he && row.en && style && style.every(Number.isFinite), id);
        // Timing and control codes remain in the game script and editable CSV.
        const visible = row.he
          .replace(/<pa>|<p6>|\{\*\}/g, "")
          .replace(/\\r?\\n|\\n/g, "\n")
          .trim();
        const text = selective(visible, row.en);
        assert(text, id);
        count++;
        return "[" + id + "]={" + [quote(text), style[1], style[0], anchor].join(",") + "}";
      }
    )
    .replace(/^\[(70678|70681)\]=\{credits=.*$/gm, (_, id: string) => {
      const row = catalog.get(id);
      assert(row?.he && row.en);
      const english = row.en.split("<br/>");
      const lines = row.he.split("<br/>");
      assert.equal(lines.length, 366);
      assert.equal(lines.length, english.length);
      const entries = lines.map((line, i) =>
        line.trim()
          ? "{" + quote(selective(line, english[i]!)) + ",1500,16777215,false,24}"
          : "false"
      );
      return "[" + id + "]={credits={" + entries.join(",") + "}},";
    });
  assert.equal(count, 17752);
  return result;
}
