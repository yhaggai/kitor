import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdirSync,writeFileSync} from 'node:fs'
import {frames} from './files.ts'
const cola=await loadImage('wide.png'),small=await loadImage('cola.png')
const canvas=createCanvas(320,325),ctx=canvas.getContext('2d')
ctx.imageSmoothingQuality='high'
mkdirSync('frames',{recursive:true})
function decal(x:number,y:number,a:number,b:number,c:number,d:number,alpha:number,img=cola){
 ctx.save();ctx.transform(a/100,b/100,c/100,d/100,x,y)
 ctx.globalAlpha=alpha;ctx.drawImage(img,0,0,100,100);ctx.restore()
}
// Piecewise linear tracks measured in scene pixels relative to (340,140).
function track(i:number,keys:number[][]){
 let left=keys[0]!
 for(const right of keys.slice(1)){
  if(i<=right[0]!){
   const t=(i-left[0]!)/(right[0]!-left[0]!)
   return left.slice(1).map((v,j)=>v+t*(right[j+1]!-v))
  }
  left=right
 }
 return left.slice(1)
}
for(const file of frames){
 const phase=file[4],i=Number(file.slice(5,-4))
 ctx.clearRect(0,0,320,325)
 decal(124,37,108,-36,22,21,.39)
 decal(161,72,98,-34,0,34,.84)
 if(phase!=='D'){
 const n=phase==='A'?i:phase==='B'?39+i:73+i
 const [x,y,a,b,c,d]=track(n,[
 [0,40,145,0,-96,24,17],[39,87,150,0,-92,15,23],[73,142,166,0,-91,4,25],
 [76,138,175,0,-91,16,24],[79,136,187,0,-91,26,24],[81,140,189,11,-84,24,26],
 [84,147,171,42,-42,22,35],[87,166,174,65,1,13,40],[89,175,181,78,32,5,37],[90,185,188,85,42,-1,39]
 ]) as [number,number,number,number,number,number]
 if(n<84){
 const [l,t,r,u,h,f,g,w,k,z]=track(n,[
 [0,40,45,100,30,121,93,159,27,-10,95],[39,87,54,145,42,164,129,174,34,-8,91],
 [73,142,70,200,66,206,168,194,38,-4,91],[76,138,80,199,70,214,179,202,34,-11,87],
 [79,136,91,196,74,219,187,206,31,-16,89],[81,151,103,201,89,228,191,205,25,-11,79],
 [84,188,129,232,124,252,207,204,4,-4,35]
 ]) as [number,number,number,number,number,number,number,number,number,number]
 ctx.save();ctx.globalCompositeOperation='destination-out';ctx.beginPath()
 ctx.moveTo(l,t);ctx.lineTo(r,u);ctx.lineTo(h,u+32);ctx.lineTo(h,250);ctx.lineTo(l,250);ctx.fill();ctx.restore()
 decal(f,g,Math.max(0,n-79)*4,-z,w,k,.9*Math.min(1,(84-n)/3))
 if(n<=79){
 ctx.save();ctx.transform(1,k/w,0,1,f-17,g-9);ctx.drawImage(cola,795,649,380,70,0,0,17,14);ctx.restore()
 }
 }
 decal(x,y,a,b,c,d,.7)
 }else if(i<34){
 const [x,y,a,b]=track(i,[[0,185,188,85,42],[7,184,192,85,40],[10,173,196,95,36],[13,155,218,110,21],[15,149,226,120,10],[18,153,229,121,-2],[23,167,250,97,-40],[26,185,257,68,-56],[28,198,256,52,-61],[31,214,247,18,-48],[34,220,242,0,-35]]) as [number,number,number,number]
 decal(x,y,a,b,0,36,Math.max(.42,.7-i*.025))
 }else if(i>=40){
 // Keep the torn metal and bullet holes on the left visible.
 const [x,y,a,b]=track(i,[[40,150,210,42,56],[42,148,211,71,56],[45,145,220,96,43],[48,148,225,110,27],[50,165,255,122,7],[56,176,261,124,-9],[61,183,260,121,-14],[73,185,272,120,-17],[95,189,266,122,-18],[105,187,269,123,-19]]) as [number,number,number,number]
 decal(x+.66*a,y+.66*b,.34*a,.34*b,2,31,.49,small)
 }
 writeFileSync('frames/'+file,canvas.toBuffer('image/png'))
}
