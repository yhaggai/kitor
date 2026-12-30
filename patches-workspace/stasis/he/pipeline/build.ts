import {renderNames} from '../names-only/select.ts'
import {dialogWidths} from "./dialog-widths.ts"
import {existsSync,readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {deflateSync} from 'node:zlib'
import {parse} from 'csv-parse/sync'
import {stringify} from 'csv-stringify/sync'
import assert from 'node:assert/strict'
import {pristine,builds} from '../editions.ts'
import {decode} from '../database.ts'
import {embed} from './glyphs.ts'
import {layout} from './layout.ts'
const input=process.argv[2]!
const {file,edition,offset,b,rows}=pristine(input)
const dir='staged.local/'+edition
mkdirSync(dir,{recursive:true})
const load=(p:string)=>JSON.parse(read(p,'utf8')) as Record<string,string>
const owners=new Map(Object.entries(load('groups.json')))
type Row={id:string,hebrew:string,english:string,context:string,audio:string}
const catalog:(Omit<Row,'id'>&{key:string})[]=parse(read('translation-catalog.csv'),{columns:true})
const source:Row[]=catalog.map(r=>({...r,id:r.key}))
const master:Record<string,string>=Object.fromEntries(source.map(r=>[r.id,r.hebrew]))
const ref=new Map(source.map(r=>[r.id,r]))
for(const key of Object.keys(master))assert(ref.has(key),key)
const slots=rows.flatMap(r=>r.langs.flatMap((l,i)=>{
 if(l.language!==0||!l.text)return []
 const key=r.id+'.'+i
 let original=ref.get(key)
 if(!original&&edition==='win'&&r.id>=33729&&r.id<=33842)original=source.find(a=>a.english===l.text)
 assert(original,key)
 const version=edition==='win'&&key==='8443.0'
 if(!version)assert.equal(l.text,original.english,key)
 const hebrew=version?'סְטֵייסִיס 1.09.5 — תַּרְגּוּם קְהִלָּתִי':master[original.id]??''
 return [{key,english:l.text,hebrew,context:r.context,audio:l.audio,offset:l.offset}]
}))
assert.equal(slots.length,edition==='mac'?6153:6144)
// Keep canonical strings intact. Select pronunciation marks only for display.
const edits=slots.filter(s=>s.hebrew).map(s=>({...s,hebrew:renderNames(s.hebrew,s.english,s.key)}))
const reserved=new Set<string>()
for(const r of rows)for(const l of r.langs)for(const c of l.text)reserved.add(c)
for(const s of edits)for(const c of s.hebrew)reserved.add(c)
const head=Buffer.from(file.subarray(0,offset+16))
const map=embed(head,edits.map(s=>s.hebrew),reserved)
const render=layout(head,map)
const geometry=dialogWidths(b)
// Break scan descriptions in logical order before reversing each line.
const visualText=(r:typeof edits[number])=>{
 const speech=/dialogue/i.test(r.context)||/dialog\//i.test(r.audio)
 const scan=owners.get(r.key)==='prose'&&/: Cursor enters object area/i.test(r.context)
 const owner=owners.get(r.key)
 const journal=owner==='manuscripts'||(owner==='prose'&&!scan&&Number(r.key)>=22429)
 // Provisional PDA width. Keep original paragraph breaks and wrap before bidi.
 const terminal=geometry(r.context)
 return render(r.hebrew,terminal??(speech||scan?28:journal?32:Infinity),!!terminal)
}
const chunks:Buffer[]=[]
let cursor=0
for(const row of edits){
 assert(!row.hebrew.includes('\0'))
 const visual=visualText(row)
 assert(!/[\u05b0-\u05bc\u05c1\u05c2\u05c7]/u.test(visual),row.key+' combining mark left in visual text')
 const n=row.offset, size=b.readUInt32LE(n)
 const t=Buffer.from(visual+'\0'),len=Buffer.alloc(4);len.writeUInt32LE(t.length)
 chunks.push(b.subarray(cursor,n),len,t);cursor=n+4+size
}
chunks.push(b.subarray(cursor))
const raw=Buffer.concat(chunks),zip=deflateSync(raw)
head.writeUInt32LE(raw.length,offset+8);head.writeUInt32LE(zip.length,offset+12)
const out=Buffer.concat([head,zip])
write(dir+'/Stasis.vis',out)
const reread=read(dir+'/Stasis.vis')
const check=decode(reread.subarray(offset),builds[edition].total)
assert(check.b.equals(raw))
const changes=new Map(edits.map(e=>[e.offset,e]))
for(const [index,r] of rows.entries()){
 const test=check.rows[index]!
 assert.equal(test.id,r.id);assert.equal(test.context,r.context);assert.equal(test.langs.length,r.langs.length)
 for(const [i,lang] of r.langs.entries()){
  const after=test.langs[i]!,edit=changes.get(lang.offset)
  assert.equal(after.language,lang.language);assert.equal(after.audio,lang.audio)
  assert.equal(after.text,edit?visualText(edit):lang.text)
 }
}
write(dir+'/glyphs.json',JSON.stringify(Object.fromEntries(map),null,2))
write(dir+'/translation-catalog.csv',stringify(slots,{header:true,columns:['key','english','hebrew','context','audio']}))
const report={edition,total:slots.length,translated:edits.length,clusters:map.size,sha256:createHash('sha256').update(out).digest('hex')}
write(dir+'/report.json',JSON.stringify(report,null,2)); console.log(report)
