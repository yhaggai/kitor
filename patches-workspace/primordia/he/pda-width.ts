import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import {pointed} from './clusters.ts'
import {parse} from 'csv-parse/sync'
import assert from 'node:assert/strict'
const files=unpack(readFileSync('local-play/Primordia.app/Contents/Resources/ac2game.dat'))
const game=files.get('game28.dta')!.bytes
for(const label of ['PDAlist1','PDAList2']){
 const p=game.indexOf(label,5965000)
 assert.equal(game.readInt32LE(p-12),62)
 assert.equal(game.readInt32LE(p+18),7)
}
const font=files.get('agsfnt7.wfn')!.bytes,table=font.readUInt16LE(15)
const rows=new Map((parse(readFileSync('primordia.csv')) as string[][]).map(r=>[r[0],r]))
const ids=new Set<string>()
for(const s of readFileSync('scenes.jsonl','utf8').trim().split('\n')){
 const {id,name,offset,key}=JSON.parse(s)
 if(name!=='game28.dta'||((offset<5043754||offset>=5046100)&&!["SYSTEM RESET","error 345"].includes(key))||!id||ids.has(id))continue
 ids.add(id)
 const [,en,he]=rows.get(id)!
 if(!he){assert(["French","Italian","de robots"].includes(en),en);continue}
 const width=[...pointed(he).toString()].reduce((s,c)=>s+font.readUInt16LE(font.readUInt16LE(table+2*c.charCodeAt(0))),0)
 assert(width<=62,JSON.stringify({width,en,he}))
}
console.log('Checked datapouch keys:',ids.size)
assert.equal(ids.size,203)
