import {createCanvas, Path2D} from "@napi-rs/canvas";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {readCatalog} from "./catalogRows";
import {digits,openFont,shape,stage} from "./fonts";

// English poster at (1,1), 1815 x 1022. Unity stores BC1 rows bottom-up.
// Draw the lettering beneath the game's separate layer of removable dirt.
export function localizeNoticeboard(data:Buffer):Buffer {
  assert.equal(data.length,2097152);
  const rows=new Map(readCatalog().map(r=>[r.key,r.hebrew]));
  const table:Record<string,string>=JSON.parse(readFileSync(join(stage,"clusters.json"),"utf8"));
  const font=openFont(readFileSync(join(stage,"10499.ttf")));
  const ctx=createCanvas(2048,1024).getContext("2d");
  ctx.scale(2,2);
  function plaque(key:string,x:number,y:number,w:number,h:number,angle:number,bg:string,ink:string) {
    const text=rows.get(key);
    assert(text,key);
    const codes=text.replace(digits,m=>table[m]);
    const run=shape(font,[...codes].reverse().map(c=>table[c]??c).join(""));
    const width=run.reduce((sum,g)=>sum+g.xAdvance,0);
    const scale=Math.min((w-18)/width,(h-8)/(1.14*font.face.upem));
    assert(scale*font.face.upem>=14,key);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.fillStyle=bg;
    ctx.fillRect(-w/2,-h/2,w,h);
    ctx.strokeStyle=ink;
    ctx.lineWidth=0.9;
    ctx.strokeRect(-w/2+3,-h/2+3,w-6,h-6);
    ctx.fillStyle=ink;
    ctx.scale(scale,-scale);
    ctx.translate(-width/2,-font.face.upem*.28);
    for(const glyph of run){
      ctx.save();
      ctx.translate(glyph.xOffset,glyph.yOffset);
      ctx.fill(new Path2D(font.glyphToPath(glyph.id)));
      ctx.restore();
      ctx.translate(glyph.xAdvance,glyph.yAdvance);
    }
    ctx.restore();
  }
  plaque("static-58",477,39,543,45,.015,"#513927","#ffe5b2");
  plaque("6603",475,110,567,95,.012,"#edc58a","#4a2f1e");
  plaque("static-59",310,184,204,40,0,"#513927","#ffe5b2");
  plaque("6211",324,252,248,88,0,"#e4ba7b","#422c1b");
  plaque("static-60",544,326,321,75,-.601,"#3c4040","#ffefd5");

  const rgba=ctx.getImageData(0,0,2048,1024).data;
  const result=Buffer.from(data);
  const rgb=(v:number)=>[(v>>11)*255/31,((v>>5)&63)*255/63,(v&31)*255/31];
  const pack=(p:number[])=>((p[0]>>3)<<11)|((p[1]>>2)<<5)|(p[2]>>3);
  const mix=(a:number[],b:number[])=>a.map((v,i)=>(2*v+b[i])/3);
  const light=(p:number[])=>p[0]+2*p[1]+p[2];
  for(let y=0;y<1024;y+=4) for(let x=0;x<1812;x+=4) {
    const offset=((1020-y)*128+x/4)*8;
    const a=rgb(data.readUInt16LE(offset)), b=rgb(data.readUInt16LE(offset+2));
    const old=[a,b,mix(a,b),mix(b,a)];
    let changed=false;
    const colors=[];
    for(let i=0;i<16;i++) {
      const p=4*((y+3-(i>>2))*2048+x+i%4);
      if(rgba[p+3]>127) {
        colors.push([rgba[p],rgba[p+1],rgba[p+2]]);
        changed=true;
      } else colors.push(old[(data.readUInt32LE(offset+4) >>> (2*i))&3]);
    }
    if(!changed)continue;
    const shades=colors.map(light);
    const hi=pack(colors[shades.indexOf(Math.max(...shades))]);
    const lo=pack(colors[shades.indexOf(Math.min(...shades))]);
    const first=Math.max(hi,lo,1), second=Math.min(hi,lo,first-1);
    result.writeUInt16LE(first,offset);
    result.writeUInt16LE(second,offset+2);
    const c=rgb(first),d=rgb(second);
    const palette=[c,d,mix(c,d),mix(d,c)].map(light);
    let bits=0;
    for(let i=0;i<16;i++) {
      const errors=palette.map(l=>Math.abs(l-shades[i]));
      bits|=errors.indexOf(Math.min(...errors))<<(2*i);
    }
    result.writeUInt32LE(bits>>>0,offset+4);
  }
  return result;
}
