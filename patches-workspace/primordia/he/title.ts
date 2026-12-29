import sharp from 'sharp'
import assert from 'node:assert/strict'
import type {unpack} from './archive.ts'

// The AGS menu flickers through lit, silhouette and fading sprite frames.
export async function title(files:ReturnType<typeof unpack>){
 const idx=files.get('sprindex.dat')!.bytes,set=files.get('acsprset.spr')!.bytes
 const count=idx.readUInt32LE(20)
 const rgba=await sharp('title-he.png').resize(320,85,{fit:'fill'}).ensureAlpha().raw().toBuffer()
 assert.equal(rgba.length,320*85*4)
 const levels=[1,0,0.25,0,1,0,1,.88,.72,.54,.35,.15]
 for(const [j,level] of levels.entries()){
  if(j===1)continue // blank frame
  const p=Number(idx.readBigUInt64LE(24+4*count+8*(4846+j)))
  assert.equal(set.readUInt32LE(p+8),320*200*4)
  assert.equal(set.readUInt32LE(p+4),320+200*65536)
  const frame=set.subarray(p+12,p+12+rgba.length)
  for(let i=0;i<frame.length;i+=4){
   const a=rgba[i+3]
   if(a<5||(!level&&rgba[i]<80)){frame.writeUInt32LE(0x00ff00ff,i);continue}
   for(let c=0;c<3;c++)frame[i+c]=Math.round(rgba[i+2-c]*level)
   frame[i+3]=level&&j>=7?Math.round(a*level):a
  }
 }
}
