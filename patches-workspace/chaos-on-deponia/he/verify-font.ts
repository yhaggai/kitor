import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadCatalog } from "./catalog.ts";
import { speechStyles, speechColor } from "./speech-styles.ts";
import { type SpeechRow } from "./font-rows.ts";
import { out } from "./staging.ts";
import { selective, unpointed } from "./niqqud.ts";
import { movieCues } from "./movie-cues.ts";

const read = (path:string) => readFileSync(join(out,"candidate",path));
const {movies,...rows} = JSON.parse(read("chaos-he/strings.json").toString());
assert.deepEqual(movies,movieCues(join(out,"inputs")));
const catalog = new Map(loadCatalog().map(([id,en,he])=>[id,{en,he}]));
assert.equal(Object.keys(rows).filter(id=>Number(id)<1_000_000).length,18069);
assert.equal(speechStyles.size,17404);
const io = read("lua/io.lua").toString();
const covered = new Set<string>();
for (const code of [io,read("lua/voices_EN.lua").toString()]) {
  const ids = new Set<string>();
  let comments = 0, changed=0;
  for (const m of code.matchAll(/^\[(\d+)\]=\{\d+,\d+,"([^"]*)",(\d+),0,0,(-2|0),0\},$/gm)) {
    const id = m[1]!;
    assert(!ids.has(id) && id===m[3]);
    ids.add(id);
    covered.add(id);
    const [text,width,size,color,height,style,role,plain] = rows[id] as [...SpeechRow,string];
    const commentary = m[4]==="-2";
    if (commentary) comments++;
    const mapping = speechStyles.get(+id);
    const timing = m[2]!.match(/<[^>]+>$/)?.[0]??"";
    const {en,he}=catalog.get(id)!;
    assert.equal(text+timing,selective(he,en),id);
    assert.equal(plain+timing,unpointed(he),id);
    assert.equal(unpointed(text),plain);
    if(text!==plain)changed++;
    assert.equal(style,mapping?.style??"fallback");
    assert.equal(role,mapping?.role??"unverified");
    assert.equal(color,commentary&&!mapping?"#ffffff":speechColor(+id,mapping?.role));
    assert.deepEqual([width,height,size],commentary?[1600,360,32]:[790,240,32]);
  }
  assert.equal(ids.size,18069);
  console.log(ids.size-comments,"speech",comments,"commentary",changed,"with reading aids");
}
const evidence:Record<string,[string,string]>=JSON.parse(readFileSync(join(out,"mode-evidence.json"),"utf8"));
assert.equal(Object.keys(evidence).length,1680);
for(const [id,[plain,marked]] of Object.entries(evidence)) {
  assert.equal(unpointed(marked),plain);
  if(id.startsWith("menu"))continue;
  const {he,en}=catalog.get(id)!;
  assert.deepEqual([plain,marked],[unpointed(he),selective(he,en)]);
  assert(!covered.has(id));
  covered.add(id);
}
assert.equal(covered.size,19701);
const ui = new Set<number>();
function checkUI(key:number,id:number,kind:string,color:string,width:number,height:number,text:string[]) {
  assert(!ui.has(key),String(key));
  ui.add(key);
  const [plain,marked]=text;
  assert(plain && marked && unpointed(marked)===plain && width>0 && height>0,String(key));
  assert.deepEqual(rows[key],[marked,width,32,color,height,kind,id,plain],String(key));
}
for(const m of io.matchAll(/^\[(\d+)\]=\{\d+,\d+,"[^"]*",(\d+),(\d+),(\d+),(-?\d+),\d+(?:,(\d+))?\},$/gm)) {
  const id=Number(m[1]),key=Number(m[2]),kind=Number(m[5]);
  if(kind===0 || kind===-2)continue;
  const width=Number(m[3]),height=Number(m[4]);
  assert.equal(key,1_000_000+id);
  const text=evidence[id]!.map(value=>{
    if(kind===-4 || kind===-5)return value.split("<br/>").map(line=>line.trim()).join("\n");
    if(kind===-1 || kind>0)return value.replace(/<pa>$/,"");
    return value.replace("{*}","").replace(/<vs=[^>]+>(?:<p2>)?/,"").replace(/^\s*-\s*/,"").trim();
  });
  const role=kind===-1?"choice":kind===-5?"roll":"ui";
  checkUI(key,id,role,kind===-1?"#e9e6de":"#ffffff",width,height,text);
  if(kind===-1) {
    const hover=Number(m[6]);
    assert.equal(hover,2_000_000+id);
    checkUI(hover,id,"choice","#ffcf40",width,height,text);
  } else assert.equal(m[6],undefined);
}
assert.equal([...ui].filter(key=>key<2_000_000).length,1632);
const menu=[...io.matchAll(/\{nil,nil,nil,(3\d{6}),(\d+),(\d+)\}/g)];
assert.equal(menu.length,50);
for(const [i,m] of menu.entries()) {
  const index=i+2;
  const key=Number(m[1]);
  assert.equal(key,3_000_000+index);
  const text=index<50
    ? evidence["menu"+index]!.map(value=>value.replace(/^(F[0-9]+|Esc|I|M) /,"\u200f$1 "))
    : Array(2).fill(index===50?"עברית":"עברית עם ניקוד מסייע");
  checkUI(key,index,"ui","#ffffff",Number(m[2]),Number(m[3]),text);
}
assert.equal(Object.keys(rows).length,18069+ui.size);
console.log(ui.size,"UI rows");
const archive = read("kitor-he/sprites.bin");
const refs=new Map<number,number>();
for(const m of io.matchAll(/\{(\d+),(\d+)\}/g)) {
  const start=Number(m[1]),length=Number(m[2]);
  if(refs.has(start))assert.equal(refs.get(start),length);
  refs.set(start,length);
}
let bytes=0;
assert.equal(refs.size,2);
const titlePlain=readFileSync(join(out,"title-plain.png"));
for(const [start,length] of [...refs].sort(([a],[b])=>a-b)) {
  assert.equal(start,bytes);
  const data=archive.subarray(start,start+length);
  assert.equal(data.readUInt32BE(),0x89504e47);
  assert.equal(data.toString("ascii",length-8,length-4),"IEND");
  if(!start)assert(data.equals(readFileSync(join(out,"title-plain.png"))));
  if(start===titlePlain.length)
    assert(data.equals(readFileSync(join(out,"title-selective.png"))));
  bytes+=length;
}
assert.equal(bytes,archive.length);
assert(!io.includes("pickerImages") && !io.includes("function mouseEventHandler("));
assert(io.includes("local function installSelector()"));
console.log(refs.size,"PNGs",bytes,"bytes",Object.keys(movies).length,"movie timelines");
