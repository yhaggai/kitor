import {unpack} from './archive.ts'
import {scriptUses} from './script-uses.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {parse} from 'csv-parse/sync'
import assert from 'node:assert/strict'
const rows=(parse(readFileSync('primordia.csv')) as string[][]).slice(1)
const byText=new Map(rows.map(r=>[r[1],r]))
const once=new Map<string,string[]>()
const other=new Set<string>()
const files=unpack(readFileSync(process.argv[2]))
const refs=new Map<string,Set<string>>()
const missed=new Set<string>()
let count=0
for(const [name,{bytes:b}] of files){
 if(!/^(game28\.dta|room\d+\.crm)$/.test(name))continue
 for(let p=b.indexOf('SCOM');p>=0;p=b.indexOf('SCOM',p+4)){
  if(b.readUInt32LE(p+4)!==90)continue
  count++
  const start=p+20+b.readUInt32LE(p+8)+4*b.readUInt32LE(p+12)
  const end=start+b.readUInt32LE(p+16)
  assert(end<=b.length)
  for(const ref of scriptUses(b,name,p,start,end)){
   const pos=Number(ref.id.slice(name.length+1)),stop=b.indexOf(0,pos)
   assert(stop>=pos&&stop<end)
   const text=b.toString('latin1',pos,stop),row=byText.get(text)
   if(!row){
    if(/^ *&\d+ /.test(text))missed.add(text)
    continue
   }
   // CREATESTRING ax, PUSHREAL ax, NUMFUNCARGS 1, LITTOREG ax <GameOnce>, CALLEXT ax.
   if(ref.symbol==='GameOnce'&&ref.distance===9&&ref.words.join(',')==='64,3,34,3,39,1,6,3'&&ref.after.join(',')==='33,3'){
    const calls=once.get(row[0])??[]
    calls.push(ref.id+'@'+ref.word)
    once.set(row[0],calls)
   }else other.add(row[0])
   const uses=refs.get(row[0])??new Set<string>()
   uses.add(ref.distance!==null&&ref.distance<=24?[ref.symbol,ref.method].filter(Boolean).join('/')||'?':'?')
   refs.set(row[0],uses)
  }
 }
}
const pending=rows.filter(r=>!r[2]&&refs.has(r[0]))
console.log({count,referenced:refs.size,pending:pending.length,missed:[...missed].slice(0,4),missingCount:missed.size})
writeFileSync('samples/uses.tsv',pending.map(([id,text])=>[[...refs.get(id)!].join('|'),id,text].join('\t')).sort().join('\n')+'\n')
import {roomLabels,gameLabels} from './labels.ts'
const labels=new Map<string,string[]>()
function record(location:string,kind:string,bytes:Buffer){
 const text=bytes.toString('latin1')
 if(!text.trim())return
 const entries=labels.get(text)??[]
 entries.push(kind+'@'+location)
 labels.set(text,entries)
}
for(const [name,{bytes:b}] of files){
 if(name==='game28.dta')gameLabels(b,record)
 if(/^room\d+\.crm$/.test(name))roomLabels(b,name,record)
}
const missing=[...labels].filter(([text])=>!byText.get(text)?.[2])
console.log('unique labels',labels.size,'pending',missing.length,'uncatalogued',missing.filter(([t])=>!byText.has(t)).length)
writeFileSync('samples/labels.tsv',missing.map(([t,uses])=>[byText.get(t)?.[0]??'-',t,uses.join('|')].join('\t')).join('\n')+'\n')

const gui=new Set<string>(JSON.parse(readFileSync('controls.json','utf8')).map((c:{text:string})=>c.text))
const events=rows.filter(([id,t])=>once.has(id)&&!other.has(id)&&!gui.has(t)&&!labels.has(t))
const mixed=rows.filter(([id])=>once.has(id)&&!events.some(r=>r[0]===id))
console.log('event only',events.length,'other uses',mixed.map(r=>r[1]),'translated events',events.filter(r=>r[2]).map(r=>r[1]))
assert(events.every(r=>!r[2]))
writeFileSync('event-keys.csv',stringify([['id','calls'],...events.map(([id])=>[id,once.get(id)!.join('|')])]))
import {stringify} from 'csv-stringify/sync'
