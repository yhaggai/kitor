import assert from "node:assert/strict";
import {readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {selective, unpointed} from "./niqqud.ts";
import {out} from "./staging.ts";

type Entry = {he:string; en:string};
export function modeAssets(code:string,catalog:Map<string,Entry>,title:[string,string],ui:Map<number,unknown[]>) {
  const evidence:Record<string,[string,string]>={};
  const lines=code.split("\n");
  function add(key:number,id:number,marked:string,plain:string,w:number,h:number,
               role="ui",color="#ffffff") {
    assert(!ui.has(key) && marked && plain && w>0 && h>0,String(key));
    ui.set(key,[marked,w,32,color,h,role,id,plain]);
    return key;
  }
  let count=0;
  for(const [i,line] of lines.entries()) {
    const m=/^(\[(\d+)\]=\{\d+,\d+,"[^"]*",)\{\d+,\d+\},(\d+),(\d+),(-?\d+),(\d+)[,}]/.exec(line);
    if(!m)continue;
    const [,prefix,id,width,height,kind,anchor]=m;
    const {he,en}=catalog.get(id!)!;
    const mode=Number(kind), n=Number(id);
    let h=Number(height);
    const choice=mode===-1, roll=mode===-5;
    // Keep even the longest labels within the selectable span of a row.
    const w=choice ? Math.min(Number(width),927) : Number(width);
    if(roll) {
      const tiles=[...line.matchAll(/\{(\d+),(\d+),\{\d+,\d+\}\}/g)];
      h=0;
      for(const tile of tiles) {
        assert.equal(Number(tile[1]),h);
        h+=Number(tile[2]);
      }
    }
    const clean=(text:string)=>{
      if(roll || mode===-4)return text.split("<br/>").map(s=>s.trim()).join("\n");
      const result=choice||mode>0?text.replace(/<pa>$/,""):text.replace("{*}","")
        .replace(/<vs=[^>]+>(?:<p2>)?/,"").replace(/^\s*-\s*/,"").trim();
      assert(!/[<>{}]/.test(result),id);
      return result;
    };
    evidence[id!]=[unpointed(he),selective(he,en)];
    const [plain,marked]=evidence[id!]!.map(clean) as [string,string];
    const key=add(1000000+n,n,marked,plain,w,h,choice?"choice":roll?"roll":"ui",choice?"#e9e6de":"#ffffff");
    const fields=[key,w,h,mode,Number(anchor)];
    if(choice)fields.push(add(2000000+n,n,marked,plain,w,h,"choice","#ffcf40"));
    lines[i]=prefix+fields.join(",")+"},";
    count++;
  }
  assert.equal(count,1632);
  const original=lines.find(line=>line.startsWith("local menuArt="))!;
  const boxes=[...original.matchAll(/\{nil,nil,nil,\{\d+,\d+\},(\d+),(\d+)\}/g)];
  assert.equal(boxes.length,49);
  const menu=["{nil,nil,nil,"+title[0]+",1196,606}"];
  for(const file of ["tips.tsv","dynamic-extra.tsv"]) {
    const rows=readFileSync(join(out,"inputs",file),"utf8").trimEnd().split("\n").slice(1);
    for(const row of rows) {
      const fields=row.split("\t");
      const tip=file==="tips.tsv";
      const en=fields[tip?2:1]!,he=fields[tip?3:2]!;
      const index=menu.length+1;
      const [,width,height]=boxes[index-1]!;
      const plain=unpointed(he),marked=selective(he,en);
      evidence["menu"+index]=[plain,marked];
      const rtl=(s:string)=>s.replace(/^(F[0-9]+|Esc|I|M) /,"\u200f$1 ");
      const key=add(3000000+index,index,rtl(marked),rtl(plain),Number(width),Number(height));
      menu.push("{nil,nil,nil,"+[key,width,height].join(",")+"}");
    }
  }
  assert.equal(menu.length,49);
  const controls=["עברית","עברית עם ניקוד מסייע"].map((text,i)=>{
    const key=add(3000050+i,50+i,text,text,540,48);
    return "{nil,nil,nil,"+key+",540,48}";
  });
  writeFileSync(join(out,"mode-evidence.json"),JSON.stringify(evidence));
  const data="local menuArt={"+menu.join(",")+"}\nlocal modeRows={}\nlocal modeHints={[1]={{"+
    title[0]+",1196,606},{"+title[1]+",1196,606}}}\nlocal modeControls={"+controls.join(",")+"}";
  return lines.join("\n").replace(/^local menuArt=.*$/m,()=>data);
}
