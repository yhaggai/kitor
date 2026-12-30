import {createCanvas} from '@napi-rs/canvas'
import {mkdirSync,writeFileSync} from 'node:fs'
export function frames(){
const files=new Map<string,Buffer>()
for(let i=0;i<50;i++){
 const c=createCanvas(1000,564),g=c.getContext('2d')
 g.scale(4,4)
 g.fillStyle='#f8fbff';g.fillRect(0,0,250,141)
 g.fillStyle=g.strokeStyle='#0648c0'
 for(const y of [15,111])g.fillRect(0,y,250,15)
 g.lineWidth=5.5
 for(const sign of [-1,1]){
  g.beginPath();g.moveTo(125,70.5-sign*31);g.lineTo(151.85,70.5+sign*15.5);g.lineTo(98.15,70.5+sign*15.5);g.closePath();g.stroke()
 }
 const out=createCanvas(250,141),ctx=out.getContext('2d')
 for(let x=0;x<250;x++){
  const p=x*.043-i*Math.PI/25
  ctx.drawImage(c,4*x,0,4,564,x,1.5*Math.sin(p),1,141)
  ctx.fillStyle='rgba(0,10,25,'+(.15+.11*Math.cos(p)+.04*Math.cos(2*p))+')';ctx.fillRect(x,0,1,141)
 }
 const tile=createCanvas(250,141),t=tile.getContext("2d")
 t.filter="blur(1.25px)"
 t.drawImage(out,6,6,238,129)
 files.set(String(i+1).padStart(4,'0')+'.png',tile.toBuffer('image/png'))
}
// The logo on the Turkish tile credits its translators. Keep the actual credits intact.
files.set('clear.png',createCanvas(110,110).toBuffer('image/png'))

return files
}
if(import.meta.main){
 const dir=process.argv[2]!
 mkdirSync(dir,{recursive:true})
 for(const [name,data] of frames())writeFileSync(dir+'/'+name,data)
}
