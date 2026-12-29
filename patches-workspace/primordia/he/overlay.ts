import assert from 'node:assert/strict'
export function startup(game:Buffer){
 // The shipped overlays extend beyond the right edge of the 320px canvas.
 const start=23012+20+56
 const widths=new Map([[19,80],[39,98],[132,49]])
 for(let k=18500;k<19700;k++){
  const off=start+4*k
  if(game.readInt32LE(off)!==500)continue
  const y=game.readInt32LE(off+20)
  if(!widths.has(y))continue
  const x=game.readInt32LE(off+40)
  assert.equal(x,y===132?130:114)
  game.writeInt32LE(widths.get(y)!,off)
  if(y===39)game.writeInt32LE(35,off+20)
  if(y===132)game.writeInt32LE(130,off+20)
  widths.delete(y)
 }
 assert.equal(widths.size,0)
}
