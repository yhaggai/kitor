import assert from 'node:assert/strict'
// Each character entry places its dialog rectangle after the two font links.
export function dialogWidths(db:Buffer){
 const marker=Buffer.from('b54a0506','hex')
 const begin=db.indexOf(marker,db.indexOf(marker)+4)
 const end=db.indexOf(marker,begin+4)
 assert(begin>0&&end>begin&&db.readUInt32LE(begin+4)===75)
 const block=db.subarray(begin,end)
 const fonts=Buffer.from('0e0000000300000000000d000000030000000000','hex')
 const result=new Map<string,number>()
 for(const match of block.toString('latin1').matchAll(/\*[ -~]{3,100}\x00/g)){
  const start=match.index
  if(block.readUInt32LE(start-4)!==match[0].length)continue
  const p=block.indexOf(fonts,start)
  if(p<0||p-start>420)continue
  const width=block.readUInt32LE(p+28)
  assert(width>=320&&width<=580,match[0])
  result.set(match[0].slice(0,-1),width)
 }
 assert(result.size>=38)
 return (context:string)=>{
  const widths=[...context.matchAll(/(?:^| - )(\*[^:\n]{2,100}):/g)].map(m=>result.get(m[1]!)).filter(n=>n!==undefined)
  if(!widths.length)return undefined
  return Math.floor(Math.min(...widths)*0.9/12)
 }
}
