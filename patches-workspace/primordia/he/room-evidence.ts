import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const files=unpack(readFileSync(process.argv[2]))
for(const [name,offset,key,hex] of [
 ['room1.crm',298592,'&9 K','02209b0b172334002639204b002c3f524f03610000'],
 ['room46.crm',4774,'&0 ?','2b003900222d3b002630203f002733410320283300']
] as const){
 const b=files.get(name)!.bytes
 assert.equal(b.readUInt16LE(),33)
 assert.equal(b.subarray(offset-8,offset+13).toString('hex'),hex)
 assert.equal(b.indexOf(key),offset)
 let block=-1,script=false
 for(let p=2;p<b.length&&b[p]!==0&&b[p]!==255;){
  const next=p+9+Number(b.readBigUInt64LE(p+1))
  assert(next<=b.length)
  if(p+9<=offset&&offset<next)block=b[p]
  if(b[p]===7){
   assert.equal(b.toString('ascii',p+9,p+13),'SCOM')
   assert.equal(b.subarray(p+9,next).indexOf(key),-1)
   script=true
  }
  p=next
 }
 assert(script)
 assert.equal(block,name==='room1.crm'?6:1)
 console.log(name,offset,key,'outside SCOM, block',block)
}
