import assert from 'node:assert/strict'
import {inflateSync,deflateSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
const u=(v:number)=>{const b=Buffer.alloc(4);b.writeUInt32LE(v);return b}
const str=(s:string)=>Buffer.concat([u(s.length+1),Buffer.from(s+'\0')])
const link=(id:number,type:number)=>Buffer.concat([u(id),u(type),Buffer.from([0,1])])
// Steam 1.0.9.5 has seven official languages. Add a distinct, bottom-centre
// flag animation and hotspot using the game's own action and object types.
export function windowsFlag(vis:Buffer){
 const i=vis.indexOf('VBIN');assert(i>0)
 const h=Buffer.from(vis.subarray(0,i+16)),d=inflateSync(vis.subarray(i+16))
 const tables:number[]=[]
 for(let p=d.indexOf('b54a0506',0,'hex');p>=0;p=d.indexOf('b54a0506',p+4,'hex'))tables.push(p)
 const insert=new Map<number,Buffer>()
 const add=(t:number,n:number,count:number,b:Buffer)=>{
  const at=tables[t]!+4
  assert.equal(d.readUInt32LE(at),n);d.writeUInt32LE(n+count,at)
  insert.set(tables[t+1]!,b)
 }
 const scene=d.indexOf(str('STASIS Language'))
 const list=d.indexOf(Buffer.concat([u(21),link(3463,6)]),scene)
 assert(list>scene&&list<scene+300)
 const end=list+4+210
 assert(d.subarray(end-10,end).equals(link(6022,6)))
 d.writeUInt32LE(23,list)
 insert.set(end,Buffer.concat([link(6023,6),link(6024,6)]))
 const obj=d.indexOf(str('FLAG Italian')),button=d.indexOf(str('BUTTON Italian'),obj)
 const hit=d.indexOf(str('BUTTON Selection ITALIAN'),button)
 assert.equal(button-obj,158);assert.equal(tables[8]!-hit,242)
 const flag=Buffer.from(d.subarray(obj,button)),area=Buffer.from(d.subarray(hit,hit+242))
 function swap(b:Buffer,old:Buffer,next:Buffer){
  const at=b.indexOf(old);assert(at>=0&&b.lastIndexOf(old)===at,old.toString('hex'))
  return Buffer.concat([b.subarray(0,at),next,b.subarray(at+old.length)])
 }
 flag.writeUInt32LE(6023,17);flag.writeUInt32LE(37,21)
 for(const k of [0,1]){
  const p=flag.indexOf(Buffer.concat([u(8586),u(9)]));assert(p>0)
  flag.writeUInt32LE(8587,p)
 }
 area.writeUInt32LE(6024,29);area.writeUInt32LE(38,33)
 for(let p=55;p<87;p+=8){
  area.writeUInt32LE(area.readUInt32LE(p)-452,p)
  area.writeUInt32LE(area.readUInt32LE(p+4)+436,p+4)
 }
 area.writeUInt32LE(3,121)
 const shortened=Buffer.concat([area.subarray(0,155),area.subarray(165)])
 for(let n=0;n<3;n++)shortened.writeUInt32LE(16920+n,125+n*10)
 add(7,2871,2,Buffer.concat([swap(flag,str('FLAG Italian'),str('FLAG Israel')),swap(shortened,str('BUTTON Selection ITALIAN'),str('BUTTON Selection HEBREW'))]))
 const a=d.lastIndexOf(str('Cursor enters object area'),tables[9])
 const stops=[a,a+100,a+200,a+315]
 const parts=[5379754,5379864,5379983,5380105,5380213,5380333,5380455,5380542,5380631,5380755,5380872,5380959,5381060]
 const shift=obj-871201
 const actions:Buffer[]=[],commands:Buffer[]=[]
 for(const [index,ids] of [[1,2],[4,5],[6,7,8,11]].entries()){
  const p=stops[index]!,q=p+d.readUInt32LE(p)+4
  assert.equal(d.readUInt32LE(q),16881+index)
  const head=Buffer.from(d.subarray(p,q+40))
  assert.equal(head.length,stops[index+1]!-p-(index===2?60:30))
  head.writeUInt32LE(16920+index,q-p);head.writeUInt32LE(ids.length,head.length-4)
  actions.push(head)
  for(const [order,id] of ids.entries()){
   const cmd=Buffer.from(d.subarray(parts[id]!+shift,parts[id+1]!+shift))
   const k=4+cmd.readUInt32LE(0)
   assert.equal(cmd.readUInt32LE(k),105357+id)
   const ref=105500+commands.length
   cmd.writeUInt32LE(ref,k);cmd.writeUInt32LE(order,k+4)
   if(id===1||id===4)cmd.writeUInt32LE(6023,k+16)
   if(id===6)cmd.writeUInt32LE(21,k+16)
   actions.push(link(ref,8));commands.push(cmd)
  }
 }
 add(8,7925,3,Buffer.concat(actions));add(9,35490,commands.length,Buffer.concat(commands))
 const start=d.indexOf(Buffer.concat([str('Italian'),u(8586)]))
 assert.equal(tables[11]!-start,4740)
 let anim=Buffer.from(d.subarray(start,tables[11])) as Buffer
 anim.writeUInt32LE(8587,12);anim.writeUInt32LE(515,33);anim.writeUInt32LE(566,37)
 anim=swap(anim,str('Italian'),str('Israel'))
 for(let n=0;n<51;n++){
  const old='MENUS\\LANGUAGES\\FLAGS\\NEW FLAGS\\ITALIAN_'+String(n).padStart(5,'0')+'.png#s#103#00'+(306+n)+'#'
  anim=swap(anim,str(old),str('kitorIL/'+String(n%50+1).padStart(4,'0')+'.png'))
 }
 add(10,2614,1,anim)
 const chunks:Buffer[]=[];let last=0
 for(const [at,extra] of [...insert].sort(([a],[b])=>a-b)){chunks.push(d.subarray(last,at),extra);last=at}
 const raw=Buffer.concat([...chunks,d.subarray(last)]),z=deflateSync(raw)
 h.writeUInt32LE(raw.length,i+8);h.writeUInt32LE(z.length,i+12)
 return Buffer.concat([h,z])
}
if(import.meta.main)writeFileSync(process.argv[3]!,windowsFlag(readFileSync(process.argv[2]!)))
