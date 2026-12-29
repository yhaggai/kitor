import assert from 'node:assert/strict'

// Logical masters. As with the toolbar, the 5 px AGS display omits vowel marks.
export const artworkText = {
 coil:'סְלִיל מַגְנֶט קְווַנְטִי', info:'מֵידָע', exit:'צֵא', battery:'סוֹלְלָה',
 enter:'אַשֵּׁר', del:'מְחַק', city:'מֶטְרוֹפּוֹל', outskirts:'שׁוּלַיִם', central:'מֶרְכָּזִית',
 calliope:'קַלַיּוֹפִּי', east:'צוּק מִז׳', west:'צוּק מַע׳', north:'צוּק צְפ׳', market:'שׁוּק יָשָׁן',
 university:'אוּנִיב׳', district:'רֹבַע ח׳', junction:'הָרִינְג׳', cathedral:'קָתֶדְרָלָה',
 plaza:'מִילֶנְיוּם', citadel:'מְצוּדָה', archives:'אַרְכִיּוֹן', port:'נָמֵל'
}
type Key=keyof typeof artworkText
const font:Record<string,string>={
 ' ':'00', '׳':'01/10',
 א:'1001/0101/0110/1001/1001',ב:'1110/0010/0010/0010/1111',ג:'011/001/001/011/101',
 ד:'1111/0010/0010/0010/0010',ה:'1111/0001/1001/1001/1001',ו:'11/01/01/01/01',
 ז:'111/010/010/010/010',ח:'1111/1001/1001/1001/1001',ט:'1011/1001/1001/1001/0110',
 י:'11/01',כ:'1110/0001/0001/0001/1110',ל:'1000/1111/0001/0001/0010/0100',
 מ:'1010/0101/0101/1001/1011',ם:'1111/0101/0101/0101/0111',נ:'011/001/001/001/111',
 ן:'11/01/01/01/01/01',ס:'1111/1001/1001/1001/0110',ע:'1001/0101/0101/0110/1100',
 פ:'1111/1001/1101/0001/1111',צ:'1001/1010/0100/0010/1111',ק:'1111/0001/1001/1010/1000/1000',
 ר:'111/001/001/001/001',ש:'10101/10101/10101/11001/01110',ת:'0111/0101/0101/0101/1101'
}

export function environment(set:Buffer,idx:Buffer){
 function sprite(id:number,w:number,h:number){
  const p=Number(idx.readBigUInt64LE(24+4*idx.readUInt32LE(20)+8*id))
  assert.equal(set.readUInt32LE(p+4),w+h*65536)
  assert.equal(set[p],4)
  assert.equal(set[p+3],0)
  const indexed=set[p+1]===33
  assert(indexed||set[p+1]===0)
  const count=indexed?set[p+2]+1:0,base=p+12+4*count
  assert.equal(set.readUInt32LE(base-4),w*h*(indexed?1:4))
  function nearest(rgb:number){
   let score=Infinity,best=0
   for(let i=0;i<count;i++){
    const off=p+8+4*i
    if(set[off+3]!==255||set.readUInt32LE(off)===0xffff00ff)continue
    const d=[0,1,2].reduce((n,k)=>n+(set[off+k]-((rgb>>>(8*k))&255))**2,0)
    if(d<score){score=d;best=i}
   }
   assert(Number.isFinite(score))
   return best
  }
  return (name:Key,left:number,top:number,width:number,ink:number,paper:number,slope=0)=>{
   const rows=[...artworkText[name].replace(/[\u0591-\u05c7]/gu,'')].reverse().map(c=>[c,font[c].split('/')] as const)
   const size=rows.reduce((n,[,r])=>n+r[0].length+1,-1)
   assert(size<=width,name+' needs '+size)
   const colors=[paper,ink].map(c=>indexed?nearest(c):c+0xff000000)
   function point(x:number,y:number,on:number){
    const col=left+x,row=top+y+Math.floor(x*slope)
    assert(col>=0&&col<w&&row>=0&&row<h)
    const k=col+row*w
    if(indexed){
     const color=set.readUInt32LE(p+8+4*set[base+k])
     assert(color>>>24===255&&color!==0xffff00ff)
     set[base+k]=colors[on]
    }else{
     const alpha=set[base+k*4+3];if(!alpha)return
     set.writeUIntLE(colors[on]&0xffffff,base+4*k,3)
    }
   }
   for(let x=0;x<width;x++)for(let y=-1;y<=5;y++)point(x,y,0)
   let x=Math.floor((width-size)/2)
   for(const [c,r] of rows){
    r.forEach((s,y)=>[...s].forEach((b,i)=>{if(b==='1')point(x+i,y-Number(c==='ל'),1)}))
    x+=r[0].length+1
   }
  }
 }
 // Technical heading only. Identification and manuscript notation are preserved.
 sprite(609,222,158)('coil',105,14,90,0x293634,0xad9b76)
 sprite(855,22,10)('battery',0,2,22,0x2b2015,0x62513e)
 sprite(2309,26,35)('exit',5,10,18,0xbc1108,0x140703,.5)
 for(const i of [3313,3314])sprite(i,47,53)('info',9,30,24,0xadeef4,0x125561)
 for(const i of [2593,2594,2595,2596,3127,3128]){
  const level=i>=3127?2:i%2===0?1:0
  sprite(i,15,11)(i<=2594||i===3128?'enter':'del',0,3,15,[0xccc2e5,0xccc2e5,0x3e3b45][level],[0x442476,0x21133b,0x0d0816][level])
 }
 for(const i of [3199,3200])sprite(i,18,11)('del',2,3,14,0x731f09,i===3199?0x302511:0x1b140b)
 const map=sprite(3204,150,181)
 // Text positions are anchored to the original GUI buttons bsubbattery through bsuboutskirts.
 const stops:[Key,number,number,number][]=[
  ['city',74,23,42],['district',29,32,26],['north',35,39,29],['market',40,47,35],
  ['university',48,54,23],['junction',30,63,22],['cathedral',91,55,30],
  ['east',82,68,28],['port',104,89,19],['archives',74,76,24],['central',72,92,30],
  ['outskirts',54,146,32],['battery',89,111,22],['citadel',54,109,24],['plaza',28,77,28],
  ['calliope',29,86,26],['west',28,96,28]
 ]
 for(const [key,x,y,w] of stops)map(key,x,y,w,0x887764,0x211a12)
}
