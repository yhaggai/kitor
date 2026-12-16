import { loadPointed, makeFont, stripMarks } from "./pointed.ts"
import assert from 'node:assert/strict'
import { formatSubtitle } from './wrap.ts'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zstdCompressSync, zstdDecompressSync } from 'node:zlib'
import { homedir } from 'node:os'
const scenes = [0,1,2,3,4,5,6,7,9,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,28,29,31,32,33,34,35,36,37,38,39,40,41,42,43,45,47,48,49,50,54,55,56,57,58,59,60,61,63,65,66,69,71,72,73,74,90,99,129,131,133,145,146]
const rows: {table:number,slot:number,he:string}[] = JSON.parse(readFileSync('extracted/rows.json','utf8'))
const cues: {movie:string,he:string}[] = JSON.parse(readFileSync('extracted/cues.json','utf8'))
const translations = new Map<number,string>()
function add(id:number, text:string) {
  assert(!translations.has(id) && text && !text.includes('\0'),String(id))
  translations.set(id,text)
}
for (const row of rows) {
  add(scenes[row.table]*65536+row.slot,row.he.replace(/^george_phone_(noreply|engaged) /,''))
}
for (const [name,first] of [['history',8454520],['finale',4784159]] as const) {
  cues.filter(c=>c.movie===name).forEach((cue,index)=>add(first+index,cue.he))
}
const ferrari = cues.filter(c=>c.movie==='ferrari').map(c=>c.he)
const parts = ferrari[3].split('... ')
assert.equal(parts.length,2)
ferrari.splice(3,1,parts[0]+'...',parts[1])
ferrari.forEach((text,i)=>add([1245217,1245218,1245220,1245221,1245222,1245223,1245224][i],text))
const source = readFileSync(process.argv[2] ?? homedir()+'/Library/Application Support/Steam/steamapps/common/Broken Sword - Shadow of the Templars Reforged/BS1R.app/Contents/Resources/text.vt7a')
assert.equal(createHash('sha256').update(source).digest('hex'),'af6856b0abab167ecf8058305e25b3b722d87f4939cc8e7403b99fa3018199d6')
const header = Buffer.from(source.subarray(0,16+16*source.readUInt32LE(12)))
const chunks: Buffer[] = [header]
let position = header.length
const hebrewSlot = 0x2d9938d7
function packed(archive:Buffer,p:number) {
  const start = archive.readUInt32LE(p+4)
  return archive.subarray(start,start+archive.readUInt32LE(p+12))
}
function entries(table:Buffer) {
  return Array.from({length:table.readUInt32LE(8)},(_,i)=>{
    const id = table.readUInt32LE(12+i*8)
    const start = table.readUInt32LE(16+i*8)
    const end = table.indexOf(0,start)
    assert(end>=start)
    return {id,text:table.toString('utf8',start,end)}
  })
}
const pointed = process.env.NIKUD === '1'
const output = pointed ? 'build/nikud' : 'build/menu'
mkdirSync(output,{recursive:true})
if(pointed) loadPointed(translations)
const additions:Record<string,string> = JSON.parse(readFileSync('nikud/additions.json','utf8'))
for(const [id,text] of Object.entries(additions)) add(Number(id),pointed?text:stripMarks(text))
for (const file of ['nikud/hints.txt','nikud/story.txt']) for (const line of readFileSync(file,'utf8').trim().split(/\r?\n/)) {
  const match = /^(1004[01]\d{3}) (.+)$/.exec(line)
  assert(match,line)
  const text = match[2].replace(/\[([^\[\]]+)\]/g,'<keyword>$1</keyword>')
  assert(!/[\[\]]/.test(text) && /\p{M}/u.test(text),line)
  add(Number(match[1]),pointed?text:stripMarks(text))
}
const ui = ['ui.txt','nikud/settings.txt','nikud/tutorial.txt','nikud/prompts.txt','nikud/objects.txt'].map(file=>readFileSync(file,'utf8').trim()).join('\n').split(/\r?\n/)
for(let p=16;p<header.length;p+=16) {
  const key = header.readUInt32LE(p)
  let bytes:Buffer = packed(source,p)
  if (key === hebrewSlot) {
    const table = zstdDecompressSync(bytes)
    const lines = entries(table)
    for(let n=0;n<ui.length;n+=2) {
      const section=lines.filter(line=>Math.floor(line.id/1000)===Number(ui[n]))
      const values=ui[n+1].split('|')
      assert.equal(section.length,values.length,ui[n])
      section.forEach(({id,text},i)=>{
        if (text!==values[i]) add(id,pointed?values[i]:stripMarks(values[i]))
      })
    }
    const clusters=pointed?makeFont([...translations.values(),...lines.map(l=>l.text)],output):new Map<string,string>()
    const preserved = lines.filter(line=>!translations.has(line.id))
    assert.deepEqual(preserved.map(line=>line.id),[2949121,10000254,10000255,10000256,10000257,10000258,10031047])
    const visual = new Map<number,string>()
    for(const [id,text] of translations) {
      const section=Math.floor(id/1000)
      let limit=Infinity
      if(id<10000000 || section===10060) limit=44
      if(section===10032 && (id<10032068 || id>10032077)) limit=36
      if(section===10040 || section===10041) limit=52
      visual.set(id,formatSubtitle(text,limit,clusters))
    }
    assert.equal(lines.filter(line=>visual.has(line.id)).length,translations.size)
    const index = Buffer.from(table.subarray(0,12+8*lines.length))
    let offset = index.length
    const strings = lines.map(({id,text},i)=>{
      index.writeUInt32LE(offset,16+8*i)
      const display=visual.get(id)??text
      const tokens=(s:string)=>s.match(/%[a-zA-Z]|<[^>]+>/g)?.sort()??[]
      assert.deepEqual(tokens(display),tokens(text),String(id))
      if(id>=10040000) assert.deepEqual(display.match(/\d+/g)?.sort(),text.match(/\d+/g)?.sort(),String(id))
      if(visual.has(id)) assert(!/\p{M}/u.test(display),String(id))
      const str = Buffer.from(display+'\0')
      offset += str.length
      return str
    })
    const rebuilt = Buffer.concat([index,...strings])
    bytes = zstdCompressSync(rebuilt)
    header.writeUInt32LE(rebuilt.length,p+8)
    header.writeUInt32LE(bytes.length,p+12)
    writeFileSync(output+'/'+key.toString(16)+'.json',JSON.stringify(lines.map(({id,text})=>({id,en:text,he:translations.get(id)??null})),null,2))
    assert.deepEqual(entries(zstdDecompressSync(bytes)),lines.map(({id,text})=>({id,text:visual.get(id)??text})))
  }
  header.writeUInt32LE(position,p+4)
  chunks.push(bytes)
  position += bytes.length
}
writeFileSync(output+'/text.vt7a',Buffer.concat(chunks))
const result = readFileSync(output+'/text.vt7a')
for(let p=16;p<header.length;p+=16) {
  if (header.readUInt32LE(p) !== hebrewSlot) assert.deepEqual(packed(result,p),packed(source,p))
  else assert.deepEqual(packed(result,p),chunks[p/16])
}
console.log(translations.size,createHash('sha256').update(result).digest('hex'))
