import assert from 'node:assert/strict'
import type {decode} from '../database.ts'
const u=(n:number)=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const str=(s:string)=>Buffer.concat([u(Buffer.byteLength(s)+1),Buffer.from(s+'\0')])
export const hebrewId=21
const record=Buffer.concat([str('Hebrew'),u(hebrewId),u(11),u(0xffffffff)])
export function appendLanguage({rows,b}:ReturnType<typeof decode>,translations:Map<number,string>){
 // VGameLanguages stores ordered references to the separate language table.
 const ids=rows.length===18039?[0,11,12,13,14,15,18,19,20]:[0,11,12,13,14,15,18]
 const link=(id:number)=>Buffer.concat([u(id),u(18),Buffer.from([0,1])])
 const list=Buffer.concat([u(ids.length),...ids.map(link)])
 const pos=b.indexOf(list)
 assert(pos>0&&pos<10000&&b.lastIndexOf(list)===pos)
 const parts:Buffer[]=[b.subarray(0,pos),u(ids.length+1),list.subarray(4),link(hebrewId)]
 let start=pos+list.length
 for(const r of rows){
  const english=r.langs.filter(l=>l.language===0&&l.text)
  if(!english.length)continue
  assert(!r.langs.some(l=>l.language===hebrewId))
  const count=r.langs[0]!.offset-4
  assert.equal(b.readUInt32LE(count),r.langs.length)
  parts.push(b.subarray(start,count),u(r.langs.length+english.length),b.subarray(count+4,r.end))
  for(const lang of english){
   const sound=lang.offset+4+b.readUInt32LE(lang.offset)
   parts.push(str(translations.get(lang.offset)??lang.text),b.subarray(sound,sound+4+b.readUInt32LE(sound)),u(hebrewId))
  }
  start=r.end
 }
 const marker=Buffer.from('b54a0506','hex')
 const count=b.indexOf(Buffer.concat([str('English'),u(0),u(0),u(0xffffffff)]),start)-4
 assert(count>start&&b.subarray(count-4,count).equals(marker))
 const n=b.readUInt32LE(count)
 assert(n===9||n===7)
 let end=count+4
 for(let i=0;i<n;i++){
  const len=b.readUInt32LE(end);assert(len>0&&len<24)
  assert(b.readUInt32LE(end+4+len)!==hebrewId)
  end+=16+len
 }
 assert(b.subarray(end,end+4).equals(marker))
 parts.push(b.subarray(start,count),u(n+1),b.subarray(count+4,end),record,b.subarray(end))
 return Buffer.concat(parts)
}
