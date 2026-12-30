import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {decode} from './database.ts'
export const builds={
 mac:{hash:"332666f8489954d57d6f75309788dafe3aff416ed3bd8e3f064b907989c05056",total:18039},
 win:{hash:"c48ac22e458610154a2617ccd1b6a7a07fa6a2bfa6287408099cd7890e49ead8",total:17986}
} as const
export function pristine(path:string){
 const file=readFileSync(path), hash=createHash("sha256").update(file).digest('hex')
 const edition=(['mac','win'] as const).find(v=>builds[v].hash===hash)
 if(!edition)throw Error('Unsupported STASIS archive, expected an unmodified Steam build')
 const offset=file.indexOf('VBIN')
 const decoded=decode(file.subarray(offset),builds[edition].total)
 return {file,edition,offset,...decoded}
}
if(import.meta.main){
 const inputs=process.argv.slice(2).map(pristine)
 const maps=inputs.map(({edition,rows})=>{
  const en=new Map<string,string>()
  const slots=new Map<number,number>()
  for(const row of rows){
   row.langs.forEach((l,i)=>{if(!l.language&&l.text)en.set(row.id+'.'+i,l.text)})
   if(row.langs.some(l=>l.language===0&&l.text))for(const lang of new Set(row.langs.map(l=>l.language)))slots.set(lang,(slots.get(lang)??0)+1)
  }
  console.log(edition,rows.length,en.size,slots)
  return en
 })
 if(maps.length===2)for(const [i,m] of maps.entries()){
  const other=maps[1-i]!
  console.log(inputs[i]!.edition,'exclusive',Array.from(m.keys()).filter(k=>!other.has(k)),'changed',Array.from(m.keys()).filter(k=>other.has(k)&&other.get(k)!==m.get(k)).length)
 }
}
