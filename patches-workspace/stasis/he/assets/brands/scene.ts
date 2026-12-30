// Sprite atlas projection in the game's 1280 × 720 coordinate space.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const signs=await loadImage('signs.png'),cola=await loadImage('wide.png')
const stage=createCanvas(1280,720),ctx=stage.getContext('2d')
ctx.imageSmoothingEnabled=true
ctx.imageSmoothingQuality='high'
ctx.translate(0,-28)
function board(row:number,x:number,y:number,w:number,tilt:number,margin:number,letterW:number){
 ctx.save()
 ctx.transform(1,tilt,0,1,x,y)
 ctx.fillStyle='#080e0e'
 ctx.fillRect(0,0,w,23)
 const left=[405,305,305,192][row]!
 if(row===3){
  ctx.drawImage(signs,1035,671,540,203,36,0,65,23)
  ctx.fillStyle='#ffd3a0';ctx.font='bold 15px monospace';ctx.fillText('A–F',5,17)
 }else ctx.drawImage(signs,left,row*222+13,1774-2*left,192,margin,0,letterW,23)
 ctx.restore()
}
board(0,98,112,194,-.577,28,112)
board(1,6,605,131,-.577,16,110)
board(2,1031,12,156,.565,31,116)
board(3,1177,542,104,.565,1,101)
writeFileSync('annex.png',stage.toBuffer('image/png'))
ctx.save()
ctx.transform(1,.565,0,1,1177,542)
ctx.drawImage(signs,195,671,744,203,0,0,104,23)
ctx.restore()
writeFileSync('mess.png',stage.toBuffer('image/png'))
ctx.clearRect(0,28,1280,720)
function decal(x:number,y:number,ax:number,ay:number,bx:number,by:number,opacity:number){
 ctx.save()
 ctx.transform(ax/100,ay/100,bx/100,by/100,x,y)
 ctx.globalAlpha=opacity
 ctx.drawImage(cola,0,0,100,100)
 ctx.restore()
}
// Upright cabinet. Leave the recessed controls and the black frame visible.
decal(380,313,0,-96,24,17,.70)
decal(433,327,0,-95,27,-10,.90)
ctx.clearRect(415,251,17,66)
ctx.save();ctx.transform(1,-.35,0,1,416,318);ctx.drawImage(cola,795,649,380,70,0,0,17,14);ctx.restore()
// Fallen cabinet, upper face and illuminated side panel.
decal(464,205,108,-36,22,21,.39)
decal(501,240,98,-34,0,34,.84)
writeFileSync('medical.png',stage.toBuffer('image/png'))
