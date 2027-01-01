import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadCatalog } from "./catalog.ts";
import { checksum } from "./original-text.ts";
import { speechColor, speechStyles } from "./speech-styles.ts";
import { choiceMask, speechRow, type SpeechRow } from "./font-rows.ts";
import { out } from "./staging.ts";

import {modeAssets} from "./mode-assets.ts";
import {movieCues} from "./movie-cues.ts";
import {render as renderTitle} from "./title.ts";
import {selective,unpointed} from "./niqqud.ts";
const source = process.argv[2];
assert(source, "Pass pristine macOS Contents/Resources");
const dest = join(out, "candidate");
for (const dir of ["lua", "kitor-he", "chaos-he"]) mkdirSync(join(dest, dir), {recursive:true});
const hook = (name:string) => readFileSync("runtime/"+name+".lua","utf8");
const patch = JSON.parse(readFileSync("patch.json","utf8"));
const sha = (b:Buffer) => createHash("sha256").update(b).digest("hex");
const pieces:Buffer[] = [];
let offset = 0;

const refs = new Map<string,string>();
function save(data:Buffer) {
  const digest=sha(data);
  const old=refs.get(digest);
  if(old)return old;
  const ref="{"+offset+","+data.length+"}";
  pieces.push(data);
  offset+=data.length;
  refs.set(digest,ref);
  return ref;
}
const catalog = new Map(loadCatalog().map(([id,en,he])=>[id,{en,he}]));
assert.equal(speechStyles.size,17404);
const ui = new Map<number,unknown[]>();
const rows = new Map<string,SpeechRow>();
const movies=movieCues(join(out,"inputs"));
function manifest() {
  const lines = [...rows].map(([id,row])=>' "'+id+'":'+JSON.stringify([selective(row[0],catalog.get(id)!.en),...row.slice(1),unpointed(row[0])]));
  for(const [id,row] of ui) lines.push(` "${id}":${JSON.stringify(row)}`);
  return "{\"movies\":"+JSON.stringify(movies)+",\n"+lines.join(",\n")+"\n}\n";
}
for (const name of ["io.lua", "voices_EN.lua"]) {
  const input = "Deponia2.app/Contents/Resources/lua/" + name;
  const file = patch.platforms.osx.files.find((entry:{path:string}) => entry.path === input);
  assert.equal(file?.source.kind, "bsdiff");
  assert.equal(file.source.input, input);
  assert.equal(file.source.path, "delta/lua/" + name + ".bsdiff");
  const original: Buffer = readFileSync(join(source,"lua",name));
  assert.equal(sha(original),file.original_sha256);
  assert.equal(sha(readFileSync(file.source.path)),file.source.sha256);
  const base = join(out,"base-"+name);
  execFileSync("bspatch",[join(source,"lua",name),base,file.source.path]);
  const bytes = readFileSync(base);
  assert.equal(sha(bytes),file.installed_sha256);
  assert(bytes.subarray(0,original.length).equals(original));
  let code = bytes.subarray(original.length).toString();
  const seen = new Set<string>();
  code = code.replace(/^\[(\d+)\]=\{(\d+),(\d+),"([^"]*)",(?:\{\d+,\d+\}|false),\d+,\d+,(-2|0),0\},$/gm,
    (_,id:string,index:string,sum:string,mask:string,kind:string)=>{
      const entry = catalog.get(id);
      assert(entry && checksum(entry.en)===+sum && !seen.has(id),id);
      seen.add(id);
      const style = speechStyles.get(+id);
      const commentary = kind==="-2";
      const color = commentary && !style ? "#ffffff" : speechColor(+id,style?.role);
      const row = speechRow(entry.he,commentary,color,style);
      const timing = entry.he.slice(row[0].length);
      assert.equal(mask.match(/<[^>]+>$/)?.[0] ?? "",timing,id);
      if (name==="io.lua") rows.set(id,row);
      else assert.deepEqual(row,rows.get(id));
      const nextMask = (row[0].replace(/[^א-ת ]/gu,"").trim() || "א")+timing;
      return "["+id+"]={"+[index,sum,JSON.stringify(nextMask),id,0,0,kind,0].join(",")+"},";
    });
  assert.equal(seen.size,18069);
  // Both hooks must install the same mask, whichever loads first.
  let choices=0;
  code=code.replace(/^(\[\d+\]=\{\d+,\d+,")([^"]*)("(?:,false|,\{\d+,\d+\}),\d+,\d+,-1,0,)/gm,
    (_,prefix:string,mask:string,suffix:string)=>{
      choices++;
      return prefix+choiceMask(mask)+suffix;
    });
  assert.equal(choices,628);
  const begin = code.indexOf("-- The profile");
  const end = code.indexOf("\n",code.indexOf("if not ok then hebrewEnabled=false"));
  assert(begin>0 && end>begin);
  code = code.slice(0,begin)+hook("init-ready")+code.slice(end);
  if (name==="io.lua") {
    const raster = code.slice(code.indexOf("local function loadRaster"),code.indexOf("local cache={}"));
    const draw = hook("draw-ready").replace("local cache={}",()=>raster+"local cache={}")
      .replace("assert(graphics.loadFromFile(path),path)","loadRaster(path)");
    code = code.slice(0,code.indexOf("local active={}"))+draw+"\n"+
      code.slice(code.indexOf("local baseLabels=kitorDraw"),code.indexOf("local pickerImages="))+
      hook("mode")+"\n"+hook("native-language")+"\n"+hook("movies")+"\nend\n";
    const plate=join(out,"inputs/plate.png");
    assert.equal(sha(readFileSync(plate)),"fde301a89a00083fa93cf3f54e03b062ce7e902f4b1da086a77773136e809ade");
    const plain=await renderTitle(plate,false), marked=await renderTitle(plate,true);
    assert(!plain.equals(marked));
    writeFileSync(join(out,"title-plain.png"),plain);
    writeFileSync(join(out,"title-selective.png"),marked);
    code=modeAssets(code,catalog,[save(plain),save(marked)],ui);
  } else {
    // The original banner system only requires lua/io on some startup routes.
    // Use its module key so later banner initialization reuses these handlers.
    code = code.trimEnd().replace(/end$/, () => hook("attach")+"\nend\n");
  }
  // Include the UI rows in the same checksum on both startup routes.
  code = code.replace("-- The first hook",()=>
    "local expectedSpeechChecksum="+checksum(manifest())+"\n"+hook("speech")+"\n-- The first hook");
  assert(code.includes("local function attachSpeech()"));
  writeFileSync(join(dest,"lua",name),Buffer.concat([original,Buffer.from(code)]));
}
writeFileSync(join(dest,"kitor-he/sprites.bin"),Buffer.concat(pieces));
writeFileSync(join(dest,"chaos-he/strings.json"),manifest());
execFileSync("clang",["-arch","x86_64","-fobjc-arc","-fblocks","-bundle","-framework","Cocoa",
  "runtime/speech.m","-o",join(dest,"chaos-he/rows.so")]);
console.log(dest,rows.size,"speech entries",pieces.length,"remaining PNGs",offset,"bytes");
