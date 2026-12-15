import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readCatalog, root, type Row } from "./catalogRows";

export const unchanged = new Set([454,1309,1311,1589,1666,4084,4524,4862,7124]);

export function merge(rows: Row[] = readCatalog()) {
  const source = readFileSync(join(root,"english.tsv"),"utf8");
  assert.equal(new Bun.CryptoHasher("sha256").update(source).digest("hex"),
    "4890fc5765a5cc2771fb64ee561d76a167db167c1dcd0f6b1efad10117c6fa95");
  const lines = source.split("\r").map(line=>line.split("\t"));
  const main = new Map(rows.filter(r=>/^\d+$/.test(r.key)).map(r=>[Number(r.key),r]));
  const labels = new Map<string,string>();
  const dialogue = new Map<number,string>();
  for (const [id, line] of lines.entries()) {
    if (!id || !line[9]) continue;
    assert.equal(line[0], String(id));
    const en = line[9];
    if (!unchanged.has(id)) {
      const row = main.get(id);
      assert(row, "Missing row " + id);
      assert.equal(row.english,en,row.key);
      const tokens = /<[^>]+>|\{[^}]+\}|%[sd]|\d+/g;
      assert.deepEqual(row.hebrew.match(tokens),en.match(tokens),row.key);
      line[9] = row.hebrew;
      main.delete(id);
    }
    dialogue.set(id,line[9]);
    if (id>=6101 && ![6753,6756].includes(id) && !en.includes("<") && en.trim()) labels.set(en.trim(),line[9]);
  }
  assert.equal(main.size,0);
  assert.equal(dialogue.size,6049);
  const ui = rows.filter(r=>r.key.startsWith("static-"));
  assert.equal(ui.length,60);
  for (const row of ui) labels.set(row.english,row.hebrew);
  return {
    dialogue,
    script: lines.map(line=>line.join("\t")).join("\r"),
    labels: Array.from(labels,([en,he])=>en+"\t"+he+"\r\n").join(""),
  };
}

if (import.meta.main) {
  const {script,labels} = merge();
  writeFileSync(join(root,"stage/Dialogues4.tsv"),script);
  writeFileSync(join(root,"stage/labels.tsv"),labels);
}
