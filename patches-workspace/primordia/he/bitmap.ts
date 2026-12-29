import {title} from "./title.ts"
import {small,panel} from "./kiosk.ts"
import {menu} from "./menu.ts"
import {clusters,pixel,prepare} from './clusters.ts'
const unicode=process.argv.includes('--pointed')
import {unpack} from './archive.ts'
import {drawings} from './hebrew-glyphs.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
export function plain(text:string){
 return Buffer.from([...prepare(text).replace(/[\u0591-\u05c7]/g,'').replace(/—/g,'--')].map(c=>{
 const cp=c.codePointAt(0)!
 if(cp<128)return cp
 assert(drawings[c],c)
 return cp-0x5d0+0xe0
 }))
}
function word(n:number){const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
function extend(b:Buffer,name:string){
 const table=b.readUInt16LE(15)
 assert.equal(b.length-table,256)
 const parts=[Buffer.from(b.subarray(0,table))]
 const pointers=Buffer.alloc(512+(unicode?2*clusters.length:0))
 b.copy(pointers,0,table)
 for(let i=128;i<256;i++)pointers.writeUInt16LE(pointers.readUInt16LE(64),2*i)
 let offset=table
 // Match ASCII punctuation and numbers to the Hebrew baseline in these three slots.
 if(unicode&&/^agsfnt[017]\.wfn$/.test(name)){
  for(let i=33;i<=126;i++){
   const p=b.readUInt16LE(table+i*2)
   const w=b.readUInt16LE(p),h=b.readUInt16LE(p+2)
   if(!w||!h)continue
   const stride=Math.ceil(w/8)
   const glyph=Buffer.concat([word(w),word(h+2),Buffer.alloc(stride*2),b.subarray(p+4,p+4+h*stride)])
   pointers.writeUInt16LE(offset,i*2)
   parts.push(glyph)
   offset+=glyph.length
  }
 }
 for(const [letter,[top,pattern]] of Object.entries(drawings)){
  const lines=pattern.split('/')
  const w=lines[0].length+1
  assert(w<=8)
  const bitmap=Buffer.from(lines.map(s=>parseInt(s.replaceAll('#','1').replaceAll('.','0').padEnd(8,'0'),2)))
  const glyph=name==="agsfnt14.wfn"?small(letter):Buffer.concat([word(w),word(9-top+lines.length),Buffer.alloc(9-top),bitmap])
  pointers.writeUInt16LE(offset,2*(letter.charCodeAt(0)-0x5d0+224))
  parts.push(glyph)
  offset+=glyph.length
 }
 if(unicode)clusters.forEach((c,i)=>{
  const g=pixel(c)
  pointers.writeUInt16LE(offset,2*(256+i))
  parts.push(g)
  offset+=g.length
 })
 parts[0].writeUInt16LE(offset,15)
 return Buffer.concat([...parts,pointers])
}
if(import.meta.main){
 const data=readFileSync(process.argv[2])
 assert.equal(createHash('sha256').update(data).digest('hex'),'fa3eef90277fa9c918ea6f53e8edc47810361d16544eb1d3f80cef1b2d2346be')
 const files=unpack(data)
 if(unicode){menu(files);await title(files)}
 if(unicode){
  const game=files.get('game28.dta')!.bytes
  assert.equal(game.readInt32LE(298),1252)
  game.writeInt32LE(0,298);panel(game)
  for(const slot of [0,1,7]){
   const base=4056+20*slot
   assert.deepEqual([0,4,8,12,16].map(n=>game.readInt32LE(base+n)),[13,1,slot===7?-1:-10,0,0])
   game.writeInt32LE(16,base+16)
  }
 }
 const extra:Buffer[]=[]
 let pos=data.length
 for(const [name,{bytes,field}] of files){
  if(!name.endsWith('.wfn'))continue
  const b=extend(bytes,name)
  data.writeBigUInt64LE(BigInt(pos),field)
  data.writeBigUInt64LE(BigInt(b.length),field+8)
  extra.push(b)
  pos+=b.length
 }
 const dest='local-play/Primordia.app/Contents/Resources/ac2game.dat'
 writeFileSync(dest,Buffer.concat([data,...extra]))
 const updated=unpack(readFileSync(dest))
 for(const [name,{bytes}] of files)assert(updated.get(name)!.bytes.equals(name.endsWith('.wfn')?extend(bytes,name):bytes))
 console.log('Verified',extra.length,'bitmap fonts')
}
