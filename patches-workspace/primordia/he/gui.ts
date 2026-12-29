import {unpack} from './archive.ts'
import {readFileSync,writeFileSync} from 'node:fs'
const files=unpack(readFileSync(process.argv[2]))
const data=files.get('game28.dta')!.bytes
let pos=5924350
const int=()=>{const n=data.readInt32LE(pos);pos+=4;return n}
const str=()=>{const end=data.indexOf(0,pos);const s=data.toString('latin1',pos,end);pos=end+1;return s}
const controls=[]
for(const type of ['button','label']){
 const count=int()
 console.log(type,count)
 for(let i=0;i<count;i++){
  const offset=pos,flags=int(),x=int(),y=int(),w=int(),h=int(),z=int(),name=str(),events=Array.from({length:int()},str)
  const sprites=type==='button'?[int(),int(),int()]:[]
  if(sprites.length)pos+=24
  const size=int(),text=data.toString('latin1',pos,pos+size)
  pos+=size+(sprites.length?4:12)
  controls.push({i,type,offset,flags,x,y,w,h,z,name,events,sprites,text})
  if(/start|game|lang|play|main|intro|help|menu|title|english|tut|begin|quit/i.test(name+' '+text))console.log(i,name,x,y,w,h,sprites,text.slice(0,45))
 }
}
writeFileSync('controls.json',JSON.stringify(controls,null,2))
const idx=files.get('sprindex.dat')!.bytes,set=files.get('acsprset.spr')!.bytes
const n=idx.readUInt32LE(20)
const summary:Record<string,number>={}
for(let i=0;i<n;i++){
 const off=Number(idx.readBigUInt64LE(24+4*n+8*i))
 if(!off)continue
 const kind=set.subarray(off,off+4).toString('hex')
 summary[kind]=(summary[kind]??0)+1
}
console.log(summary)
