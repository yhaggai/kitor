import * as fk from 'fontkit'
import assert from 'node:assert/strict'
export const split=(s:string)=>[...new Intl.Segmenter('he').segment(s.replace(/([גזצץ])([׳'])([\u05b0-\u05bc]+)/gu,"$1$3$2"))].map(x=>x.segment)
function font(b:Buffer){
 const parsed=fk.create(b);assert('numGlyphs' in parsed);const f=parsed
 const entries=Array.from({length:b.readUInt16BE(4)},(_,i)=>12+16*i)
 function table(s:string){const e=entries.find(i=>b.toString('ascii',i,i+4)===s);assert(e);return b.readUInt32BE(e+8)}
 const head=table('head'),loc=table('loca'),gly=table('glyf'),met=table('hmtx')
 assert.equal(b.readInt16BE(head+50),1)
 const offset=(id:number)=>gly+b.readUInt32BE(loc+4*id)
 const slot=(c:number)=>f.glyphForCodePoint(c).id
 function usable(c:number){const id=slot(c);return id>0&&id<b.readUInt16BE(table('hhea')+34)&&offset(id+1)-offset(id)>=44}
 function add(c:number,s:string){
  const id=slot(c), p=offset(id),run=f.layout(s,s.startsWith('יִ')?{ccmp:false}:{})
  assert(run.glyphs.length<=4)
  const base=f.glyphForCodePoint(s.charCodeAt(0))
  const pieces=run.glyphs.map((g,i)=>({g,x:run.positions[i]!.xOffset,y:run.positions[i]!.yOffset})).sort((a,b)=>b.g.advanceWidth-a.g.advanceWidth)
  assert(pieces[0]!.g.advanceWidth>0 && pieces.every(p=>p.g.id>0),s)
  for(const part of pieces.slice(1)){
   const box=part.g.bbox
   if(box.maxY<=0){
    part.y=-100-box.maxY
    if(s.startsWith('ק'))part.x=base.advanceWidth*0.65-(box.minX+box.maxX)/2
    if(s.startsWith('ך'))part.x=base.advanceWidth*0.29-(box.minX+box.maxX)/2
   }
   // Some faces lose their dagesh anchor when a holam is also present.
   if(part.g.id===slot(0x5bc)&&s.includes('ֹ')){
    const simple=f.layout(s[0]!+'ּ')
    const anchor=simple.positions[simple.glyphs.findIndex(g=>g.id===part.g.id)]!
    part.x=anchor.xOffset
    part.y=anchor.yOffset
   }
   if(part.g.id===slot(0x5bc)&&s.startsWith('י')){
    part.x=(base.bbox.minX+base.bbox.maxX-box.minX-box.maxX)/2
    part.y=base.bbox.minY-55-box.maxY
   }
   if(part.g.id===slot(0x5b9)&&s.startsWith('ל'))part.x=base.advanceWidth*0.51-(box.minX+box.maxX)/2
   if(s.startsWith('ע')&&box.maxY<=0&&box.maxX-box.minX>600)part.y-=105
   if(part.g.id===slot(0x5c1))part.x=base.bbox.maxX-150-(box.minX+box.maxX)/2
   if(part.g.id===slot(0x5c2))part.x=base.bbox.minX+150-(box.minX+box.maxX)/2
  }
  // Reserve room for wide vowels under narrow letters, including adjacent qamats.
  let advance=base.advanceWidth
  if(['יָ','יָּ','יֻּ','וָ','זֻ'].includes(s.normalize())){
   const left=Math.min(...pieces.map(({g,x})=>g.bbox.minX+x))
   const dx=Math.max(0,Math.ceil(44-left))
   for(const piece of pieces)piece.x+=dx
   advance=Math.max(advance+dx,Math.ceil(Math.max(...pieces.map(({g,x})=>g.bbox.maxX+x))+44))
  }
  const bounds=[Math.min(...pieces.map(({g,x})=>g.bbox.minX+x)),Math.min(...pieces.map(({g,y})=>g.bbox.minY+y)),Math.max(...pieces.map(({g,x})=>g.bbox.maxX+x)),Math.max(...pieces.map(({g,y})=>g.bbox.maxY+y))]
  b.fill(0,p,offset(id+1));b.writeInt16BE(-1,p)
  bounds.forEach((x,i)=>b.writeInt16BE(Math.round(x),p+2+2*i))
  pieces.forEach(({g,x,y},i)=>{const j=p+10+8*i;b.writeUInt16BE(3+(i+1<pieces.length?32:0),j);b.writeUInt16BE(g.id,j+2);b.writeInt16BE(Math.round(x),j+4);b.writeInt16BE(Math.round(y),j+6)})
  b.writeUInt16BE(advance,met+4*id);b.writeInt16BE(Math.round(bounds[0]!),met+4*id+2)
 }
 function finish(){
  b.writeUInt32BE(0,head+8)
  function sum(start:number,len:number){let s=0;for(let i=start;i<start+len;i+=4)s=(s+b.readUInt32BE(i))>>>0;return s}
  let end=0
  for(const e of entries){let start=b.readUInt32BE(e+8),len=b.readUInt32BE(e+12);end=Math.max(end,start+len);b.writeUInt32BE(sum(start,len),e+4)}
  b.writeUInt32BE((0xb1b0afba-sum(0,end))>>>0,head+8)
 }
 return {usable,add,finish}
}

// Use slots from both embedded faces with identical codepoints and enough bytes
// for four components. Do not grow the fonts or shift unrelated VIS resources.
export function embed(b:Buffer,strings:string[],reserved:Set<string>){
 const fonts=[313510,1007386].map(o=>font(b.subarray(o)))
 const map=new Map<string,string>()
 const clusters=new Set<string>()
 for(const text of strings)for(const s of split(text.normalize('NFD')))if(s.length>1&&/^[א-ת]/u.test(s))clusters.add(s)
 const slots:number[]=[]
 for(const [lo,hi] of [[0xe000,0xf8ff],[0x2800,0x28ff],[0x2500,0x25ff],[0x2700,0x27bf]] as const){
  for(let c=lo;c<=hi;c++)if(!reserved.has(String.fromCharCode(c))&&fonts.every(f=>f.usable(c)))slots.push(c)
 }
 assert(slots.length>=clusters.size,`Need ${clusters.size} slots, have ${slots.length}`)
 for(const s of [...clusters].sort()){
  const c=slots[map.size]!
  for(const f of fonts)f.add(c,s)
  map.set(s,String.fromCharCode(c))
 }
 for(const f of fonts)f.finish()
 return map
}
