import {readFileSync,writeFileSync} from 'node:fs'
import {parse} from 'csv-parse/sync'
import {stringify} from 'csv-stringify/sync'
import assert from 'node:assert/strict'
const sources=(parse(readFileSync('sources.csv')) as string[][]).slice(1)
export function master(csv=readFileSync('translation-catalog.csv','utf8')){
 const [header,...edits]=parse(csv) as string[][]
 assert.deepEqual(header,['id','context','english','hebrew'])
 const byId=new Map(edits.map(row=>[row[0],row]))
 assert.equal(byId.size,edits.length)
 const consumed=new Set<string>()
 const rows=sources.map(([id,hex,rule])=>{
  const en=Buffer.from(hex,'hex').toString('latin1')
  let he=''
  if(rule==='copy')he=en
  else if(rule==='uppercase'){assert.equal(en,'m');he='M'}
  else if(rule!=='skip'){
   assert(rule==='pointed'||rule==='short')
   const key=id.split('-')[0]+'-1'
   const edit=byId.get(key)
   assert(edit&&edit.length===4&&edit[1].trim()&&edit[2]===en,id)
   he=edit[3]
   assert(/[א-ת]/.test(he)&&!/[\0\r\n]/.test(he),id)
   if(rule==='pointed')assert(/[\u05b0-\u05c7]/.test(he),id+' missing niqqud')
   const tokens=/^ *&\d+ *|%[ds]|\d+|\*|\[BLANK\]|\[|\]/g
   assert.deepEqual(he.match(tokens),en.match(tokens),id)
   consumed.add(key)
  }
  return [id,en,he,hex]
 })
 assert.equal(consumed.size,edits.length)
 return rows
}
if(import.meta.main)writeFileSync('primordia.csv',stringify([['id','english','hebrew','source_hex'],...master()]))
