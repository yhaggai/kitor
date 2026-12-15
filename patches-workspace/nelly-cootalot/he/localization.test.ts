import { expect, test } from "bun:test";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { merge } from "./catalog";
import { root, readCatalog } from "./catalogRows";
import { translations, replaceCues } from "./commentary";
import { mapping, stage, faces, openFont, digits } from "./fonts";

const rows = readCatalog();
test("only editable IDs are exposed",()=>{
  expect(rows.length).toBe(6956);
  expect(rows.filter(r=>r.key.startsWith("commentary-")).length).toBe(864);
  expect(rows.find(r=>r.key==="454")).toBeUndefined();
});
test("preserves timing and commas",()=>{
  const head="Dialogue: 0,0:00:04.00,0:00:06.00,Default,,0,0,0,,";
  const source="[Events]\r\n"+head+"ABK: Original, with a comma\r\n";
  expect(replaceCues(source,493,{"493.1":"ABK: שָׁלוֹם, נֶלִי"})).toBe("[Events]\r\n"+head+"ABK: שָׁלוֹם, נֶלִי\r\n");
});
test("niqqud is attached to letters",()=>{
  for(const {hebrew} of rows) {
    expect(hebrew).not.toMatch(/(?<![א-תְ-ֽׁׂ])[ְ-ֽׁׂ]/);
    expect(hebrew).not.toMatch(/[א-ת][ְ-ֻ][ּׁׂ]*[ְ-ֻ]/);
  }
});
const owned = Bun.file(join(root,"english.tsv")).size > 0;
test.skipIf(!owned)("puzzle passwords, labels and lines agree",()=>{
  const he = (id:number)=>mergeResult.get(id)!;
  const mergeResult=merge().dialogue;
  for(const id of [287,454]) expect(he(id)).toContain("R!dx5pF2z");
  for(let i=6818;i<=6823;i++) expect(he(7104)).toContain(he(i));
  for(const [id,...ids] of [[7115,6843,6863,6864,6846,6847,6421,6849],
     [7116,6871,6872,6873,6874,6875,6709,6877],[7117,6852,6881,6882,6855,6856,6853,6858]])
    expect(he(id).split("<br>").slice(2)).toEqual(ids.map(he));
  for(const [id,start] of [[7126,6568],[7128,6828],[7129,6834]])
    he(id).split("<br>").forEach((s,i)=>expect(s.trim()).toBe(he(start+i)));
});
test.skipIf(!owned)("desktop and Worker edits reach dialogue, commentary and UI",()=>{
  const dir=mkdtempSync(join(tmpdir(),"nelly-csv-"));
  try {
    const path=join(dir,"edited.csv");
    const csv=readFileSync(join(root,"translation-catalog.csv"),"utf8");
    const edited=csv.replace("277,<i>Sigh</i>,<i>אֲנָחָה</i>,","277,<i>Sigh</i>,<i>אֲנָחָה כְּבֵדָה</i>,");
    writeFileSync(path,edited);
    const changed=merge(readCatalog(path));
    const baseline=merge();
    expect(changed.script).toBe(baseline.script.replace("\t<i>אֲנָחָה</i>\t","\t<i>אֲנָחָה כְּבֵדָה</i>\t"));
    expect(changed.labels).toBe(baseline.labels);
    const updated=rows.map(r=>["commentary-493.24","static-1"].includes(r.key)?{...r,hebrew:r.hebrew+"!"}:r);
    const cues=translations();
    expect(Object.keys(cues)).toHaveLength(885);
    expect(translations(updated)).toEqual({...cues,"493.24":cues["493.24"]+"!"});
    expect(merge(updated).labels).toContain(rows.find(r=>r.key==="static-1")!.hebrew+"!");
  } finally {rmSync(dir,{recursive:true});}
});
test.skipIf(!owned)("every shaped character exists in each Unity font",()=>{
  const table=mapping();
  expect(JSON.parse(readFileSync(join(stage,"clusters.json"),"utf8"))).toEqual(table);
  const text=rows.map(r=>r.hebrew).join(" ").replace(/<[^<>]+>/g,"").replace(digits,m=>table[m]);
  for(const id of faces.keys()){
    const font=openFont(readFileSync(join(stage,id+".ttf")));
    for(const c of new Set(text)) expect(font.nominalGlyph((table[c]??c).codePointAt(0)!)).toBeTruthy();
  }
});
