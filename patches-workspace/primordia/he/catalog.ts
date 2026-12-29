import {master} from "./master.ts"
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {parse} from 'csv-parse/sync'
function read(path:string){return (parse(readFileSync(path)) as string[][]).slice(1)}
export function catalog(){
 const rows=master()
 const events=new Map(read('event-keys.csv').map(([id,calls])=>[id,calls]))
 const fixed=new Map(read('preserved.csv').map(([id,key,why])=>[id,{key,why}]))
 assert.equal(events.size,431)
 assert.equal(fixed.size,421)
 assert.equal(rows.length,8079)
 const occurrences=new Map<string,number>()
 const translations=new Map<string,string>()
 const output:string[][]=[]
 for(const row of rows){
  assert.equal(row.length,4)
  const [id,en,he,hex]=row
  const bytes=Buffer.from(hex,'hex')
  assert.equal(bytes.toString('hex'),hex,id)
  assert.equal(bytes.toString('latin1'),en,id)
  const count=(occurrences.get(hex)??0)+1
  occurrences.set(hex,count)
  assert.equal(id,createHash('sha256').update(bytes).digest('hex').slice(0,16)+'-'+count)
  if(translations.has(en))assert.equal(translations.get(en),he,id)
  translations.set(en,he)
  const keep=fixed.get(id)
  if(keep){
   assert.equal(keep.key,en,id)
   assert(keep.why.trim())
   fixed.delete(id)
  }
  if(keep||events.delete(id))assert.equal(he,'','Protected key '+id)
  else{
   assert(he.trim()&&!he.includes('\0'),'Missing or invalid target '+id)
   output.push(row)
  }
 }
 assert.equal(events.size+fixed.size,0)
 return output
}
if(import.meta.main){
 const rows=catalog()
 console.log(rows.length,'targets including',rows.filter(r=>r[1]===r[2]).length,'intentional matches')
}
