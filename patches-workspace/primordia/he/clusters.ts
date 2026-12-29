import {master} from "./master.ts"
import {creditLine,creditNames} from './latin.ts'
import {drawings} from './hebrew-glyphs.ts'
import {parse} from 'csv-parse/sync'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const pattern=/[א-ת][\u0591-\u05c7]*/gu
const rows=master()
export const clusters=[...new Set([...Object.keys(drawings),...rows.flatMap(r=>r[2].normalize('NFD').match(pattern)??[])])]
export function prepare(text:string){
 const cue=text.match(/^ *&\d+ */)?.[0]??''
 const body=text.slice(cue.length)
 if(/^2 3 5 7 11 13 17 19\[/.test(body))return body.split("[").map(line=>[...line].reverse().join("")).join("[")
 if(creditLine.test(body)||/^\d+(?: +\d+)+$/.test(body))return cue+[...body].reverse().join("")
 return cue+text.slice(cue.length).replace(/—/g,'--').replace(new RegExp(creditNames.source+"|"+/(?<![A-Za-z0-9])\.\d+|[A-Za-z0-9]+(?:[.,:+/-][A-Za-z0-9]+)*(?:\([A-Za-z0-9]+\))*|[()<>]/.source,"g"),s=>{
  if(s==='('||s===')')return s==='('?')':'('
  if(s==='<'||s==='>')return s==='<'?'>':'<'
  return [...s].reverse().join('')
 })
}
export function pointed(text:string){
 const encoded=prepare(text).normalize('NFD').replace(pattern,c=>{
  const i=clusters.indexOf(c)
  assert(i>=0)
  return String.fromCodePoint(256+i)
 })
 assert(!/[\u0591-\u05ff]/.test(encoded),text)
 return Buffer.from(encoded)
}
const marks:Record<string,string[]>={
 'ְ':['010','000','010'],'ֱ':['10101','00000','00100'],'ֲ':['10000','00111','10000'],'ֳ':['10111','00010','10010'],
 'ִ':['010'],'ֵ':['101'],'ֶ':['101','010'],'ַ':['111'],'ָ':['111','010'],'ֻ':['100','010','001'],'ׇ':['111','010','010']
}
export function pixel(cluster:string){
 const [letter,...dots]=[...cluster]
 const [top,pattern]=drawings[letter]
 const rows=pattern.split('/')
 const vowel=dots.find(d=>marks[d])
 const below=vowel?marks[vowel]:[]
 const width=Math.max(rows[0].length,below[0]?.length??0,3)
 const x=['ו','י'].includes(letter)?width-2:Math.floor((width-rows[0].length)/2)
 const bits=Buffer.alloc(14)
 function set(x:number,y:number){assert(x>=0&&x<7&&y<14);bits[y]|=128>>x}
 rows.forEach((row,i)=>[...row].forEach((p,j)=>{if(p==='#')set(x+j,9-top+i)}))
 for(const d of dots){
  if(marks[d])continue
  if(d==='ּ'){
   const points:Record<string,[number,number]>={
    ו:[0,5],י:[0,4],ג:[0,4],נ:[0,5],ז:[3,5],ל:[2,5],מ:[3,5],
    פ:[3,6],ק:[2,4],צ:[0,6],ת:[4,5],ש:[2,4],ט:[2,5],ה:[2,5]
   }
   const [dx,dy]=points[letter]??[Math.floor((width-1)/2),5]
   assert(!(bits[dy]&(128>>dx)),cluster)
   set(dx,dy)
  }
  else if(d==='ׂ'||d==='ֹ')set(letter==='ל'?2:0,0)
  else if(d==='ׁ')set(width-1,0)
  else throw Error(cluster)
 }
 below.forEach((row,i)=>[...row].forEach((p,j)=>{if(p==='1')set((letter==='ך'?0:letter==='ק'?2:Math.floor((width-row.length)/2))+j,letter==='ך'?5+i:10+i)}))
 return Buffer.concat([Buffer.from([width+1,0,14,0]),bits])
}
