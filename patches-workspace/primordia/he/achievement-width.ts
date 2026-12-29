import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import {inspect} from "./tra.ts"
import {compact} from "./kiosk.ts"
import {parse} from 'csv-parse/sync'
import assert from 'node:assert/strict'
const files=unpack(readFileSync('local-play/Primordia.app/Contents/Resources/ac2game.dat'))
const game=files.get('game28.dta')!.bytes
const rows=new Map((parse(readFileSync('primordia.csv')) as string[][]).map(r=>[r[0],r]))
const {keys,targets}=inspect("Hebrew.tra")
const ids=readFileSync("scenes.jsonl","utf8").trim().split("\n").map(s=>JSON.parse(s)).filter(r=>r.name==="game28.dta"&&r.offset>=2839792&&r.offset<2841450).map(r=>r.id)
assert.equal(ids.length,86)
assert.equal(game.readInt32LE(5964119),14)
for(let i=0;i<86;i+=3){
for(const offset of [0,1]){
const [id,en,,hex]=rows.get(ids[i+offset])!
assert.equal(compact.has(id),offset===1)
const he=Buffer.from(targets[keys.indexOf(hex)],"hex").toString()
const font=files.get(offset?"agsfnt14.wfn":"agsfnt7.wfn")!.bytes,table=font.readUInt16LE(15)
const width=(s:string)=>[...s].reduce((n,c)=>n+font.readUInt16LE(font.readUInt16LE(table+2*c.charCodeAt(0))),0)
let line='',lines=[]
for(const word of he.split(' ')){
 if(width((line+' '+word).trim())>121){lines.push(line);line=''}
 line=(line+' '+word).trim()
}
lines.push(line)
assert(lines.length<=offset+1 && lines.every(l=>width(l)<=121),en)
}}
