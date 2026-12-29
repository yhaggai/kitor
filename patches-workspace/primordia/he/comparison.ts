import {unpack} from './archive.ts'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {inspect} from './tra.ts'
import assert from 'node:assert/strict'
const root='local-play/Primordia.app/Contents/Resources/'
const files=unpack(readFileSync(root+'ac2game.dat'))
const {keys,targets}=inspect(root+'Hebrew.tra')
const samples:[number,string,string][]=[[0,'Gold dialogue','&11 What happened?'],[1,'Green dialogue','&16 Boss?'],[7,'Instructions','Press any key']]
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="980" height="395"><rect width="980" height="395" fill="#181b20"/><g font-family="Helvetica" fill="#f0f0e9" font-size="18"><text x="182" y="34">English</text><text x="603" y="34">Hebrew with niqqud</text></g>'
for(const [i,[slot,style,en]] of samples.entries()){
 const font=files.get('agsfnt'+slot+'.wfn')!.bytes,table=font.readUInt16LE(15)
 const idx=keys.indexOf(Buffer.from(en).toString('hex'))
 assert(idx>=0,en)
 const target=Buffer.from(targets[idx],'hex').toString().replace(/^&\d+ +/,'')
 const y=78+i*110
 svg+='<text x="18" y="'+(y+28)+'" font-family="Helvetica" font-size="15" fill="#cbd2dc">'+style+'</text>'
 for(const [column,text] of [en.replace(/^&\d+ +/,''),[...target].reverse().join('')].entries()){
  let x=column?603:182
  svg+='<path d="M'+x+' '+(y+36)+'h350" stroke="#44515d"/>'
  for(const c of text){
   const off=font.readUInt16LE(table+2*c.charCodeAt(0)),w=font.readUInt16LE(off),h=font.readUInt16LE(off+2)
   for(let row=0;row<h;row++)for(let col=0;col<w;col++)if(font[off+4+row*Math.ceil(w/8)+(col>>3)]&(128>>(col%8))){
    svg+='<rect x="'+(x+col*4)+'" y="'+(y+row*4)+'" width="4" height="4" fill="'+['#d9c585','#a4d1be','#ffffff'][i]+'"/>'
   }
   x+=4*w
  }
  assert(x<(column?976:598))
 }
}
await sharp(Buffer.from(svg+'</svg>')).png().toFile('comparison.png')
