import sharp from "sharp"
const sample=Buffer.alloc(152*110)
import {kiosk,small} from './kiosk.ts'
import {drawings} from './hebrew-glyphs.ts'
import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import {inspect} from './tra.ts'
import {parse} from 'csv-parse/sync'
import assert from 'node:assert/strict'
const files=unpack(readFileSync('local-play/Primordia.app/Contents/Resources/ac2game.dat'))
const font=files.get('agsfnt14.wfn')!.bytes,table=font.readUInt16LE(15)
assert.equal(kiosk.size,77)
const seen=new Set<string>()
for(const letter of Object.keys(drawings)){
 const p=font.readUInt16LE(table+2*(letter.charCodeAt(0)-0x5d0+224))
 const g=font.subarray(p,p+12)
 assert(g.equals(small(letter)))
 seen.add(g.toString("hex"))
}
assert.equal(seen.size,27)
const {targets}=inspect('Hebrew.tra')
const rows=(parse(readFileSync('primordia.csv')) as string[][]).slice(1).filter(r=>r[2])
let count=0
for(const [i,[id,en,he]] of rows.entries()){
 if(!kiosk.has(id))continue
 count++
 const lines=Buffer.from(targets[i],"hex").toString().split("[").flatMap(line=>{
  if(!en.startsWith("DUNES["))return [line]
  // The Dunes entries use paragraph breaks and AGS word wrapping.
  const wrapped:string[]=[]
  let current=""
  for(const word of line.split(" ")){
   const candidate=current?current+" "+word:word
   const w=[...candidate].reduce((v,c)=>v+font.readUInt16LE(font.readUInt16LE(table+2*c.charCodeAt(0))),0)
   if(w>151){wrapped.push(current);current=word}
   else current=candidate
  }
  return [...wrapped,current]
 })
 assert(lines.length<=13)
 for(const [n,line] of lines.entries()){
 let width=0
 for(const c of line){
 const code=c.charCodeAt(0)
 assert(code<128||code>=224&&code<=250)
 const p=font.readUInt16LE(table+2*code)
 assert(font.readUInt16LE(p+2)<=8)
 if(count===1)for(let y=0;y<font.readUInt16LE(p+2);y++)for(let x=0;x<font.readUInt16LE(p);x++)if(font[p+4+y]&(128>>x))sample[(8*n+y)*152+152-width-font.readUInt16LE(p)+x]=255
 width+=font.readUInt16LE(p)
 }
 if(width>152){console.log(en.split("[")[0],width,he.split("[")[n]);process.exitCode=1}
 }
}
assert.equal(count,kiosk.size)
console.log(count,"kiosk pages")
await sharp(sample,{raw:{width:152,height:110,channels:1}}).resize(608,440,{kernel:'nearest'}).png().toFile('samples/kiosk.png')
