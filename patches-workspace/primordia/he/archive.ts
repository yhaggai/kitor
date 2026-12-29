import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parse} from 'csv-parse/sync'
import {createHash} from 'node:crypto'
export function unpack(data:Buffer){
 assert.equal(data.subarray(0,7).toString('hex'),'434c49421a1e00')
 assert.equal(data.readUInt32LE(11),1)
 let cursor=data.indexOf(0,15)+1
 const count=data.readUInt32LE(cursor)
 cursor+=4
 const entries=new Map<string,{bytes:Buffer,field:number}>()
 for(let i=0;i<count;i++){
  const end=data.indexOf(0,cursor)
  assert(end>cursor&&data[end+1]===0)
  const name=data.toString('ascii',cursor,end).toLowerCase()
  const start=Number(data.readBigUInt64LE(end+2)),size=Number(data.readBigUInt64LE(end+10))
  assert(start+size<=data.length&&!entries.has(name))
  entries.set(name,{bytes:data.subarray(start,start+size),field:end+2})
  cursor=end+18
 }
 return entries
}
if(import.meta.main){
 const data=readFileSync(process.argv[2])
 const files=unpack(data)
 const sources=new Map<string,string[]>()
 const lines:string[]=[]
 const rows=(parse(readFileSync('primordia.csv')) as string[][]).slice(1)
 const byText=new Map(rows.map(r=>[r[1],r[0]]))
 for(const [name,{bytes}] of files){
  if(!/^(game28\.dta|room\d+\.crm)$/.test(name))continue
  if(name==='game28.dta')console.log(bytes.subarray(0,70).toString('latin1'))
  const text=bytes.toString('latin1')
  for(const match of text.matchAll(/[\x20-\x7e\x80-\xff]{2,}(?=\0)/g)){
   const key=match[0],id=byText.get(key)
   if(id){
    const evidence=sources.get(id)??[]
    evidence.push(name+'@'+match.index)
    sources.set(id,evidence)
   }
   if(id||/^&\d+ /.test(key))lines.push(JSON.stringify({name,offset:match.index,id,key}))
  }
 }
 console.log(files.size,sources.size,lines.length)
 writeFileSync('scenes.jsonl',lines.join('\n')+'\n')
 writeFileSync('archive-summary.json',JSON.stringify({sha256:createHash('sha256').update(data).digest('hex'),files:files.size,matched:sources.size,fonts:[...files.keys()].filter(n=>/\.(wfn|ttf)$/.test(n))},null,2))
}
