import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from './catalog.ts'
import {prepare} from './clusters.ts'
import {kiosk,small} from './kiosk.ts'
import {drawings} from './hebrew-glyphs.ts'

test('every kiosk page has a draft and every special query remains a lookup key',()=>{
 const rows=catalog()
 assert.equal(rows.filter(([id])=>kiosk.has(id)).length,77)
 for(const query of ['OBLIQUE','REDLIEN','ART','CREATED','LIES','ESCAPE','ORACLE']){
  assert(!rows.some(([,en])=>en===query))
 }
})
test('compact kiosk alphabet fits eight rows with distinct final forms',()=>{
 const shapes=Object.keys(drawings).map(letter=>small(letter))
 assert.equal(new Set(shapes.map(b=>b.toString('hex'))).size,27)
 for(const glyph of shapes){
  assert.equal(glyph.length,12)
  assert.equal(glyph.readUInt16LE(2),8)
  assert(glyph.readUInt16LE()<=8)
 }
})
test('prime sequence reads left to right within each AGS line',()=>{
 const source=catalog().find(([,s])=>s.startsWith('2 3 5 7 11 13 17 19['))![1]
 const rendered=prepare(source).split('[').map(line=>[...line].reverse().join(''))
 assert.deepEqual(rendered,source.split('['))
})
import {master} from './master.ts'
import {readFileSync} from 'node:fs'
test('a contribution changes the mapped target without altering other rows',()=>{
 const csv=readFileSync('translation-catalog.csv','utf8')
 const before=master(csv)
 const updated=master(csv.replace(before[0][2],'מָה אֵרַע לְךָ?'))
 assert.equal(updated[0][2],'מָה אֵרַע לְךָ?')
 assert.deepEqual(updated.slice(1),before.slice(1))
})
test('catalog rejects altered source, stripped pointing and changed cues',()=>{
 const csv=readFileSync('translation-catalog.csv','utf8')
 const [first]=master(csv)
 for(const bad of [csv.replace(first[1],'different'),csv.replace(first[2],'מה קרה'),csv.replace(first[2],'&15 '+first[2])]){
  assert.throws(()=>master(bad))
 }
})
