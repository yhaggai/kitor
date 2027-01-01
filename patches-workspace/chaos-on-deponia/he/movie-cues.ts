import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {selective, unpointed} from "./niqqud.ts";

function seconds(timestamp:string) {
  const [h,m,s]=timestamp.split(":").map(Number);
  return h!*3600+m!*60+s!;
}
function events(path:string) {
  return readFileSync(path,"utf8").split(/\r?\n/).filter(line=>line.startsWith("Dialogue:")).map(line=>{
    const fields=line.split(",");
    const start=seconds(fields[1]!),end=seconds(fields[2]!);
    const text=fields.slice(9).join(",");
    assert(start>=0 && end>start && text);
    return {start,end,text};
  });
}
export function movieCues(root:string) {
  const timeline:Record<string,[number,number,string,string][]>={};
  let total=0;
  for(const line of readFileSync(join(root,"tracks.tsv"),"utf8").trimEnd().split("\n").slice(1)) {
    const [name,,track,count]=line.split("\t");
    if(track==="none") {assert.equal(count,"0");continue;}
    assert(name && /^video\.vv\d{3}$/.test(name) && !timeline[name]);
    const file=name+"."+track+".ass";
    const source=events(join(root,"source",file)),he=events(join(root,"he",file));
    assert.equal(source.length,Number(count));
    assert.equal(he.length,source.length);
    timeline[name]=he.map(({start,end,text},i)=>{
      assert.equal(start,source[i]!.start);
      assert.equal(end,source[i]!.end);
      assert(/[א-ת]/u.test(text) && !/[{}\\]/.test(text));
      total++;
      return [start,end,selective(text,source[i]!.text),unpointed(text)];
    });
  }
  assert.equal(total,470);
  assert.equal(Object.keys(timeline).length,42);
  return timeline;
}
