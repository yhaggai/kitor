import { createRequire } from 'node:module'
const bidi = createRequire(import.meta.url)('bidi-js')() as {
  getEmbeddingLevels(text:string, direction:string):unknown
  getReorderedIndices(text:string,levels:unknown):number[]
  getMirroredCharacter(text:string):string|undefined
}

// Resolve direction on Hebrew base letters before substituting composed glyphs.
export function formatSubtitle(text:string,limit:number,clusters=new Map<string,string>()):string {
  const units = text.normalize('NFC').match(/<image=[A-Za-z0-9_]+>|<keyword>[^<]+<\/keyword>|[א-ת]\p{M}+|%[dsmYHMS]|[^]/gu)??[]
  const proxy = units.map(c=>c.startsWith('<')?'A':c.startsWith('%')?'1':c[0]).join('')
  const lines:string[]=[]
  for(let start=0;start<units.length;) {
    let end=units.length
    if(end-start>limit) {
      const target=start+(end-start)/Math.ceil((end-start)/limit)
      const candidates=Array.from(proxy.matchAll(/(?<=\S) (?=\S)/g),m=>m.index).filter(i=>i>start&&i<=start+limit)
      if(candidates.length) end=candidates.reduce((a,b)=>Math.abs(a-target)<=Math.abs(b-target)?a:b)
    }
    const line=proxy.slice(start,end)
    const levels=bidi.getEmbeddingLevels(line,'rtl')
    const indices=bidi.getReorderedIndices(line,levels)
    lines.push(indices.map(index=>{
      const c=units[start+index]
      if(c.startsWith('<keyword>') && /[א-ת]/.test(c)) {
        return '<keyword>'+formatSubtitle(c.slice(9,-10),Infinity,clusters)+'</keyword>'
      }
      if(c.startsWith('<')) return c
      return clusters.get(c.normalize('NFD'))??bidi.getMirroredCharacter(c)??c
    }).join(''))
    start=end+1
  }
  return lines.join('\n')
}
