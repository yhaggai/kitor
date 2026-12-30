import assert from 'node:assert/strict'
import {inflateSync,deflateSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
export function flag(vis:Buffer){
 const i=vis.indexOf('VBIN')
 assert(i>0)
 const h=Buffer.from(vis.subarray(0,i+16)),d=inflateSync(vis.subarray(i+16))
 assert.equal(d.length,h.readUInt32LE(i+8))
 const lua='tu2 = "Turkish 2"'
 const at=d.indexOf(lua)
 assert(at>0&&at===d.lastIndexOf(lua))
 d.write('tu2 = "Hebrew"   ',at)
 for(const [name,n] of [['Change language to Turkish 2',2],["If 'Turkish 2' is current language",1]] as const){
  let j=-1
  for(let a=0;a<n;a++){
   j=d.indexOf(name,j+1);assert(j>0)
   const k=j+name.length+17
   assert.equal(d.readUInt32LE(k),20);assert.equal(d.readUInt32LE(k+4),18)
   d.writeUInt32LE(21,k)
  }
  assert.equal(d.indexOf(name,j+1),-1)
 }
 const parts:Buffer[]=[]
 let pos=0
 for(let n=1;n<=50;n++){
  const file=String(n).padStart(4,'0')+'.png'
  const path='MENUS/LANGUAGES/FLAGS/NEW FLAGS/TURKISH Main_'+file+'#s#103#00'+(356+n)+'#'
  const j=d.indexOf(path,pos)
  assert(j>pos&&d.readUInt32LE(j-4)===path.length+1)
  const out=Buffer.from('kitorIL/'+file+'\0'),l=Buffer.alloc(4)
  l.writeUInt32LE(out.length)
  parts.push(d.subarray(pos,j-4),l,out);pos=j+path.length+1
 }
 const logo='MENUS/LANGUAGES/23 Studios Logo.png#s#103#00457#'
 const j=d.indexOf(logo,pos)
 assert(j>pos&&d.readUInt32LE(j-4)===logo.length+1)
 const blank=Buffer.from('kitorIL/clear.png\0'),len=Buffer.alloc(4)
 len.writeUInt32LE(blank.length)
 parts.push(d.subarray(pos,j-4),len,blank,d.subarray(j+logo.length+1))
 const raw=Buffer.concat(parts),z=deflateSync(raw)
 h.writeUInt32LE(raw.length,i+8);h.writeUInt32LE(z.length,i+12)
 return Buffer.concat([h,z])
}
if(import.meta.main)writeFileSync(process.argv[3]!,flag(readFileSync(process.argv[2]!)))
