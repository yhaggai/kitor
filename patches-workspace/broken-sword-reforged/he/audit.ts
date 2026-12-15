import ot from 'opentype.js'
import sharp from 'sharp'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='build/nikud/'
const font=ot.parse(Uint8Array.from(readFileSync(dir+'local.otf')).buffer)
const entries: [string,string][] = Object.entries(JSON.parse(readFileSync(dir+'clusters.json','utf8')))
const letters=Array.from({length:27},(_,i)=>String.fromCharCode(0x5d0+i))
const all=[...letters.map(c=>[c,c]),...entries]
const bounds=[]
let body=''
for(const [i,[text,char]] of all.entries()){
  const glyph=font.charToGlyph(char)
  assert(glyph.index,text)
  const x=i%12*96,y=Math.floor(i/12)*87
  const path=glyph.getPath(x+24,y+46,51)
  const box=path.getBoundingBox()
  bounds.push({text,code:char.charCodeAt(0),bounds:glyph.getBoundingBox()})
  assert(box.y1>y-4&&box.y2<y+70,text)
  body+='<path stroke="#c1d3dc" d="M'+x+' '+(y+19)+'h95 M'+x+' '+(y+46)+'h95"/>'+path.toSVG(2)+'<text x="'+(x+4)+'" y="'+(y+80)+'" font-size="10">'+Array.from(text,c=>c.charCodeAt(0).toString(16)).join(' ')+'</text>'
}
writeFileSync(dir+'bounds.json',JSON.stringify(bounds,null,2))
await sharp(Buffer.from('<svg width="1152" height="'+Math.ceil(all.length/12)*87+'" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/>'+body+'</svg>')).png().toFile(dir+'audit.png')
const prior=ot.parse(Uint8Array.from(readFileSync('/System/Library/Fonts/Supplemental/Arial Unicode.ttf')).buffer)
const lines: {id:number,en:string,he:string}[]=JSON.parse(readFileSync(dir+'2d9938d7.json','utf8'))
const map = new Map(entries)
const rowIds=[10030001,10030006,65536,65537,65538]
let comparison='<rect width="100%" height="100%" fill="#17191e"/>'
for(const [i,label] of ['English','Hebrew','Hebrew with niqqud'].entries()) {
  comparison+='<text fill="white" font-size="22" x="'+(i*610+20)+'" y="35">'+label+'</text>'
}
for(const [i,id] of rowIds.entries()){
  const row=lines.find(line=>line.id===id)!
  for(const [col,source] of [row.en,row.he.replace(/\p{M}/gu,''),row.he].entries()){
    const face=col===1?prior:font
    const units=source.normalize('NFD').match(/[א-ת]\p{M}+|./gu)??[]
    let x=col===0?20:col*610+580
    let y=95+i*122
    for(const word of units.map(c=>map.get(c)??c).join('').split(' ')){
      const text=col===0?word:[...word].reverse().join('')
      const width=face.getAdvanceWidth(text,28)
      if(col===0?x+width>590:x-width<col*610+15){x=col===0?20:col*610+580;y+=36}
      const path=face.getPath(text,col===0?x:x-width,y,28)
      path.fill='#fff6db'
      comparison+=path.toSVG(2)
      x+=(col===0?1:-1)*(width+8)
    }
  }
}
await sharp(Buffer.from('<svg width="1830" height="685" xmlns="http://www.w3.org/2000/svg">'+comparison+'</svg>')).resize(1200).png().toFile(dir+'comparison.png')
