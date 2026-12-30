import factory from 'bidi-js'
import {split} from './glyphs.ts'
import * as fk from 'fontkit'
import assert from 'node:assert/strict'
const bidi=factory()
// Classify each grapheme by its base letter before encoding to font slots.
export function order(line:string,map:Map<string,string>){
 if(!/[א-ת]/u.test(line))return line
 const parts=split(line.normalize('NFD'))
 const base=parts.map(s=>s[0]!).join('')
 // Treat Latin blood-group suffixes, spaced codes, heights and GNS tag identifiers as single LTR runs.
 const directional=base.replace(/\b(?:AB|[ABO])[+-](?=[.\s]|$)|\b\d+ GNS\b|\b\d(?: \d){2,}\b|\b\d+'\d+\b/g,run=>'L'.repeat(run.length))
 const levels=bidi.getEmbeddingLevels(directional,'rtl')
 return bidi.getReorderedIndices(directional,levels).map(i=>{
  const s=parts[i]!
  if(map.has(s))return map.get(s)!
  assert(!/^[א-ת]./u.test(s),'Unencoded cluster '+s)
  return levels.levels[i]!%2?bidi.getMirroredCharacter(s)??s:s
 }).join('')
}
export function layout(file:Buffer,map:Map<string,string>){
 const font=fk.create(file.subarray(313510))
 assert('numGlyphs' in font)
 const widths=new Map<string,number>()
 const width=(s:string)=>[...s].reduce((sum,c)=>{
  if(!widths.has(c))widths.set(c,font.glyphForCodePoint(c.codePointAt(0)!).advanceWidth/font.unitsPerEm)
  return sum+widths.get(c)!
 },0)
 return (text:string,em=Infinity,terminal=false)=>text.split(/(<br\/>|\n)/g).map(line=>{
  if(!/[א-ת]/u.test(line))return line
  const prefix=line.match(/^\s*<0>\s*/)?.[0]??''
  line=line.slice(prefix.length)
  const out:string[]=[]
  let buf=''
  for(const tok of line.match(/\d+ GNS\b|\b\d(?: \d){2,}\b[.,!?]?|\S+|\s+/gu)??[]){
   if(buf.trim()&&tok.trim()&&width(order(buf+tok,map))>em){
    out.push(order(buf.trimEnd(),map));buf=''
   }
   buf+=tok
  }
  out.push(order(buf,map))
  if(terminal)return prefix+out.map(s=>{
   const pad=Math.max(0,Math.floor((em-width(s))/width('\u00a0')))
   return '\u00a0'.repeat(pad)+s.replaceAll(' ','\u00a0')
  }).join(' ')
  return prefix+out.join('\n')
 }).join('')
}
