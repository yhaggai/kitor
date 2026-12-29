import assert from 'node:assert/strict'
const tiny:Record<string,string[]>={
 צ:['1001','1010','0100','0010','1111'],
 א:['1001','0101','0110','1001','1001'],
 ט:['1011','1001','1001','1001','0110'],
 ע:['1001','0101','0101','0110','1100'],
 ן:['11','01','01','01','01','01'],
 כ:['1110','0001','0001','0001','1110'],
 ו:['11','01','01','01','01'],
 ש:['10101','10101','10101','11001','01110'],
 מ:['1010','0101','0101','1001','1011'],
 ר:['111','001','001','001','001']
}
export function toolbar(set:Buffer,idx:Buffer){
 const count=idx.readUInt32LE(20)
 for(let n=0;n<12;n++){
  const offset=Number(idx.readBigUInt64LE(24+4*count+8*(6032+n)))
  assert.equal(set[offset+1],33)
  assert.equal(set.readUInt16LE(offset+4),19)
  assert.equal(set.readUInt16LE(offset+6),14)
  const size=set[offset+2]+1,at=offset+12+4*size
  assert.equal(set.readUInt32LE(at-4),266)
  const letters=[...['צא','טען','כוון','שמור'][Math.floor(n/3)]].reverse().map(c=>tiny[c])
  let x=Math.floor((19-letters.reduce((w,l)=>w+l[0].length+1,-1))/2)
  const pixels=new Set<number>()
  for(const rows of letters){
   rows.forEach((s,y)=>[...s].forEach((v,i)=>{if(v==='1')pixels.add((4+y)*19+x+i)}))
   x+=rows[0].length+1
  }
  const colors=n%3===0?(n<3?[0xff9fa3,0x623b30]:[0xc6fffa,0x386264]):n%3===1?[0x75614f,0x33261e]:[0x4f4035,0x241911]
  const indices=[0x110c08,...colors].map(rgb=>{
   let best=0,diff=Infinity
   for(let j=0;j<size;j++){
    const d=[0,1,2].reduce((s,k)=>s+(set[offset+8+4*j+k]-((rgb>>(8*k))&255))**2,0)
    if(d<diff){best=j;diff=d}
   }
   return best
  })
  assert.notEqual(indices[0],indices[1])
  for(let y=2;y<=10;y++)for(let a=0;a<19;a++){
   const i=y*19+a
   set[at+i]=indices[pixels.has(i)?1:[1,-1,19,-19].some(k=>pixels.has(i+k))?2:0]
  }
 }
}
