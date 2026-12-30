import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {pristine,builds} from '../editions.ts'
import {decode} from '../database.ts'
import {deflateSync} from 'node:zlib'
import {appendLanguage,hebrewId} from './language.ts'
import assert from 'node:assert/strict'
const src=pristine(process.argv[2]!)
const {edition,offset,rows}=src
const root='staged.local/'+edition+'/'
const staged=read(root+'Stasis.vis')
const rendered=decode(staged.subarray(offset),builds[edition].total)
const lookup=new Map<number,string>()
for(const [i,r] of rows.entries())for(const [j,l] of r.langs.entries()){
 if(!l.language&&l.text)lookup.set(l.offset,rendered.rows[i]!.langs[j]!.text)
}
const data=appendLanguage(src,lookup),z=deflateSync(data),header=Buffer.from(staged.subarray(0,offset+16))
header.writeUInt32LE(data.length,offset+8);header.writeUInt32LE(z.length,offset+12)
const path=root+'selectable.vis'
write(path,Buffer.concat([header,z]))
const check=decode(read(path).subarray(offset),builds[edition].total)
for(const [i,r] of rows.entries()){
 const row=check.rows[i]!
 const flat=(l:typeof r.langs[number])=>[l.language,l.text,l.audio]
 assert.equal(row.id,r.id);assert.equal(row.context,r.context)
 assert.deepEqual(row.langs.map(flat),[...r.langs.map(flat),...r.langs.filter(l=>!l.language&&l.text).map(l=>[hebrewId,lookup.get(l.offset),l.audio])])
}
console.log(path,lookup.size,'Hebrew fields, original text and audio intact')
