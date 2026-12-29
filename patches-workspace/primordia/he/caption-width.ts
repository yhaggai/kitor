import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import {pointed} from './clusters.ts'
import {parse} from 'csv-parse/sync'
import assert from 'node:assert/strict'
const files=unpack(readFileSync('local-play/Primordia.app/Contents/Resources/ac2game.dat'))
const game=files.get('game28.dta')!.bytes
const rows=new Map((parse(readFileSync('primordia.csv')) as string[][]).map(r=>[r[0],r]))
const scenes=readFileSync('scenes.jsonl','utf8').trim().split('\n').map(s=>JSON.parse(s))
for(const [name,pos,fontOffset,limit,slot,expected] of [['taglabel',5961488,26,135,5,28],['lflashbax',5965197,19,192,7,50]] as const){
 assert.equal(game.indexOf(name,5924350),pos)
 assert.equal(game.readInt32LE(pos-12),limit)
 assert.equal(game.readInt32LE(pos+fontOffset),slot)
 const font=files.get('agsfnt'+slot+'.wfn')!.bytes,table=font.readUInt16LE(15)
 const ids=new Set<string>()
 for(const {id,offset,name:file} of scenes){
  if(!id||file!=='game28.dta'||ids.has(id))continue
  if(slot===5?!(offset>=1394337&&offset<=1395189||offset===1420092||offset===5049069):!(offset>=5033730&&offset<5035700))continue
  const [,en,he]=rows.get(id)!
  if(slot===7&&!/^(>|DATA |CONDITION |INFERENCE|DIRECTIVE |EMERGENCY )/.test(en))continue
  assert(he,en)
  ids.add(id)
  const width=[...pointed(he).toString()].reduce((s,c)=>s+font.readUInt16LE(font.readUInt16LE(table+2*c.charCodeAt(0))),0)
  assert(width<=limit,JSON.stringify({en,width,limit}))
 }
 assert.equal(ids.size,expected)
 console.log(name,ids.size,"fit",limit)
}
