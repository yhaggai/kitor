import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {formatSubtitle} from './wrap.ts'
import {stripMarks} from './pointed.ts'
import ot from 'opentype.js'

type Row = {id:number,en:string,he:string|null}
const catalog = (name:string):Row[] => JSON.parse(readFileSync('build/'+name+'/2d9938d7.json','utf8'))
const plain = catalog('menu')
const pointed = catalog('nikud')
const clusters = new Map<string,string>(Object.entries(JSON.parse(readFileSync('build/nikud/clusters.json','utf8'))))

test('the two catalogs agree except for authored marks',()=>{
  assert.equal(pointed.length,11792)
  assert.deepEqual(pointed.map(row=>({...row,he:row.he===null?null:stripMarks(row.he)})),plain)
  assert.deepEqual(plain.filter(row=>row.he===null).map(row=>row.en),['*','A3','B3','C3','D3','E3','%d/%m/%Y    %H:%M:%S'])
  assert.equal(pointed.filter(row=>row.he&&/\p{M}/u.test(row.he)).length,1319)
})

test('all hints and story paragraphs are pointed and have intact highlights on each line',()=>{
  const rows=pointed.filter(row=>row.id>=10040000&&row.id<10042000)
  assert.equal(rows.length,506)
  for(const {id,he,en} of rows) {
    assert(he&&/\p{M}/u.test(he),String(id))
    const display=formatSubtitle(he,52,clusters)
    assert.equal(display.match(/<keyword>[^<>\n]+<\/keyword>/g)?.length??0,en.match(/<keyword>/g)?.length??0,String(id))
    for(const line of display.split('\n')) {
      const markupWidth=(line.match(/<keyword>/g)?.length??0)*'<keyword></keyword>'.length
      assert(line.length-markupWidth<=52,String(id))
    }
  }
  assert.equal(formatSubtitle('מלך אל <keyword>D3</keyword>.',52),'.<keyword>D3</keyword> לא ךלמ')
  assert.equal(formatSubtitle('חפשו את <keyword>מפתח המלון</keyword>.',12),'תא ושפח\n.<keyword>ןולמה חתפמ</keyword>')
  assert.equal(formatSubtitle('תהילים 22:21',52),'22:21 םיליהת')
})

test('rebuilt font covers the entire Hebrew slot',()=>{
  const font=ot.parse(Uint8Array.from(readFileSync('build/nikud/local.otf')).buffer)
  const chars=new Set(pointed.flatMap(row=>Array.from(formatSubtitle(row.he??row.en,Infinity,clusters))))
  for(const char of chars) assert(font.charToGlyphIndex(char),char)
})
