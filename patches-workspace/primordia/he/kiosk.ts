import descriptions from "./achievement-descriptions.json" with {type:"json"}
import assert from 'node:assert/strict'
import {drawings} from './hebrew-glyphs.ts'
import pages from "./pages.json" with {type:"json"}
export const kiosk=new Set(pages)
export const compact=new Set([...pages,...descriptions])
export function panel(game:Buffer){
 assert.equal(game.indexOf('Label17',5961587),5961611)
 assert.equal(game.readInt32LE(5962137),7)
 game.writeInt32LE(14,5962137)
 assert.equal(game.readInt32LE(5964119),7)
 game.writeInt32LE(14,5964119)
 const base=4056+20*14
 assert.deepEqual([0,4,8,12,16].map(n=>game.readInt32LE(base+n)),[13,1,-1,0,0])
 game.writeInt32LE(8,base+16)
}
// Six body rows with a one-pixel ascender and descender.
export function small(letter:string){
 const [top,pat]=drawings[letter]
 const rows=pat.split('/')
 const width=rows[0].length+1
 const bits=Buffer.alloc(8)
 for(let i=0;i<rows.length;i++){
  const y=7-top+i
  const dest=y<0?0:y>6?7:1+Math.round(y*5/6)
  bits[dest]|=parseInt(rows[i].replaceAll('#','1').replaceAll('.','0').padEnd(8,'0'),2)
 }
 return Buffer.concat([Buffer.from([width,0,8,0]),bits])
}
