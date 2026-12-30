import {inflateSync} from 'node:zlib'
export function decode(file:Buffer,expectedTotal=18039){
if(file.toString('ascii',0,4)!=='VBIN'||file.readUInt32LE(12)!==file.length-16)throw Error('Expected extracted VBIN')
const b=inflateSync(file.subarray(16),{maxOutputLength:64<<20})
if(b.length!==file.readUInt32LE(8))throw Error('Size mismatch')
const u=(i:number)=>b.readUInt32LE(i)
let p=0
function str(){
 const len=u(p);p+=4
 if(!len)return ''
 if(b[p+len-1]!==0)throw Error('string '+p)
 const s=b.toString('utf8',p,p+len-1);p+=len
 return s
}
const rows=[]
p=b.indexOf("Id: 6 - : ")-4
const total=u(p-4)
for(let index=0;index<total;index++){
 const context=str()
 const id=u(p), count=u(p+12)
 if(u(p+8)!==0xffffffff)throw Error(context+" "+p)
 if(count>12)throw Error(context)
 p+=16
 const langs=Array.from({length:count},()=>{const offset=p,text=str(),audio=str(),language=u(p);p+=4;return {offset,text,audio,language}})
 rows.push({id,context,langs,end:p})
}
if(total!==expectedTotal||new Set(rows.map(r=>r.id)).size!==total)throw Error('Unknown text table')
return {rows,b}
}
