import {unpointed} from "./niqqud.ts";
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'

export const text=readFileSync(new URL('./title-text.tsv',import.meta.url),'utf8').trimEnd().split('\n').slice(1).map(r=>r.split('\t')[1]!)
export const bounds={x:477,y:252,width:1196,height:606}
const {width:W,height:H}=bounds
const svg=(content:string)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W*2}" height="${H*2}" viewBox="0 0 ${W} ${H}">${content}</svg>`)

type Glyph={char:string,x:number,angle:number,path:string,studs:[number,number][],marks:string}
const dot=(x:number,y:number)=>`M${x-8} ${y}a8 8 0 1 0 16 0a8 8 0 1 0 -16 0`
const shva=(x:number)=>dot(x,164)+dot(x,187)
// Right-to-left outlines, baseline y=140. The vowel marks have their own
// contours so their counters stay open inside the heavy keyline.
const letters:Glyph[]=[
{char:'לְ',x:965,angle:4,path:'M-4 -47L39 -48L38 1L137 -1L135 36L72 142L25 141L93 37L-1 39Z',studs:[[13,-30],[117,16],[53,125]],marks:shva(51)},
{char:'דֶ',x:811,angle:-2,path:'M-2 4L127 0L128 37L106 38L110 140L69 139L67 39L0 40Z',studs:[[18,22],[87,24],[90,124]],marks:dot(76,164)+dot(102,164)+dot(89,186)},
{char:'פּ',x:637,angle:1,path:'M3 2L99 0Q144 0 144 47L142 139L1 141L1 105L102 105L103 53Q103 35 89 35L42 36L42 56L57 56L56 84L2 85Z',studs:[[20,21],[122,49],[123,120],[17,123]],marks:dot(79,69)},
{char:'וֹ',x:541,angle:-3,path:'M0 1L52 0L53 139L11 141L11 35L0 34Z',studs:[[27,17],[31,122]],marks:dot(27,-25)},
{char:'נְ',x:400,angle:-2,path:'M28 2L93 1L100 138L1 141L0 106L58 103L54 37L27 36Z',studs:[[73,19],[78,118],[17,123]],marks:shva(51)},
{char:'יָ',x:289,angle:3,path:'M0 0L64 2L62 73L21 73L22 37L1 35Z',studs:[[44,18],[43,56]],marks:'M14 158H62V171H46L44 190H30L29 171H14Z'},
{char:'ה',x:100,angle:-4,path:'M2 1L138 0L137 141L95 140L97 37L1 36ZM2 65L42 63L43 141L0 142Z',studs:[[19,19],[115,21],[117,120],[20,122],[21,80]],marks:''},
]
assert.equal(letters.map(l=>l.char).join(''),text[1])
function logo(partial:boolean){
const paths=letters.map(({x,angle,path,marks,studs},i)=>{
 const outline=(stroke:string,width:number,fill:string,dy=0)=>`<path d="${path}" fill="${fill}" stroke-linejoin="round" stroke="${stroke}" stroke-width="${width}" transform="translate(0,${dy})"/>`
 return `<g transform="translate(${x},326) rotate(${angle} 65 76)">
 <defs><clipPath id="c${i}"><path d="${path}"/></clipPath></defs>
 ${outline('#30404b',24,'#30404b',6)}
 ${outline('#26213d',22,'#26213d')}
 ${outline('#f6f2ee',14,'#f6f2ee')}
 ${outline('#2d2433',5,'url(#teal)')}
 <g clip-path="url(#c${i})" transform="translate(0,${i%2?10:-5})">
 <path d="M-8 10L158 74L158 91L-8 27Z" fill="#97d5dc" opacity=".44" stroke="#243949" stroke-width="2"/>
 <path d="M-4 116L157 93L157 111L-4 134Z" fill="#143d56" opacity=".52" stroke="#1d263e" stroke-width="2"/>
 <path d="M-20 69L158 31" stroke="#cffbff" opacity=".39" stroke-width="1.5"/>
 <path d="M-12 43L168 4" stroke="#fff" opacity=".19" stroke-width="1.6"/>
 </g>
 ${outline('#302638',4,'none')}
 ${studs.map(([x,y])=>`<g transform="translate(${x},${y})"><circle r="5.5" cy="1" fill="#16273a"/><circle r="4.2" fill="#7badbb"/><path d="M-3 0Q-3 -3 1 -3" fill="none" stroke="#e3f2ec" stroke-width="1.8"/></g>`).join('')}
 <path d="${partial && [1,2,3].includes(i) ? marks : ""}" fill="#14394e" stroke="#fcf6de" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>
 </g>`
}).join('')
return svg(`<defs><linearGradient id="teal" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#60b8c1"/><stop offset=".42" stop-color="#3394a4"/><stop offset="1" stop-color="#125470"/></linearGradient></defs>${paths}`)
}

export async function render(plate:string,partial:boolean){
const backing=await sharp(plate).extract({left:26,top:86,width:1762,height:698}).resize(W,H,{fit:'fill'}).ensureAlpha().raw().toBuffer()
for(let p=3;p<backing.length;p+=4)if(backing[p]!>220)backing[p]=255
const upper=await sharp({text:{text:unpointed(text[0]!),rgba:true,font:'Times New Roman Bold 340',fontfile:'/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf'}}).png().toBuffer()
const mask=await sharp(upper).resize(1760,310,{fit:'fill'}).extend({top:20,bottom:28,left:30,right:30,background:'#00000000'}).extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
const {width,height}=mask.info
async function color(fill:string,radius:number){
 const softened=radius?await sharp(mask.data,{raw:{width,height,channels:1}}).blur(radius).threshold(40).greyscale().raw().toBuffer():mask.data
 return sharp({create:{width,height,channels:3,background:fill}}).joinChannel(softened,{raw:{width,height,channels:1}}).png().toBuffer()
}
const headline=await sharp({create:{width:W*2,height:H*2,channels:4,background:'#00000000'}}).composite([
 {input:await color('#273549',5),left:W-width/2+6,top:178},
 {input:await color('#d3e3ed',4),left:W-width/2,top:166},
 {input:await color('#2e435c',0),left:W-width/2,top:166},
 {input:logo(partial),top:0,left:0}
]).png().toBuffer()
return sharp(backing,{raw:{width:W,height:H,channels:4}}).composite([{input:await sharp(headline).resize(W,H).png().toBuffer()}]).png().toBuffer()
}
