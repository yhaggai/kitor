import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {clusters,pixel} from './clusters.ts'
import {unpack} from './archive.ts'
import {inspect} from './tra.ts'
const root='local-play/Primordia.app/Contents/Resources/'
assert(readFileSync(root+'Hebrew.tra').equals(readFileSync('Hebrew.tra')))
const {targets}=inspect(root+'Hebrew.tra')
const active=new Set(targets.flatMap(t=>[...Buffer.from(t,'hex').toString()].map(c=>c.charCodeAt(0))))
for(const code of active)assert(code<128||(code>=224&&code<=250)||clusters[code-256],String(code))
const files=unpack(readFileSync(root+'ac2game.dat'))
const cells:string[]=[],bounds:object[]=[]
let fonts=0
for(const [name,{bytes:b}] of files){
 if(!name.endsWith('.wfn'))continue
 fonts++
 const table=b.readUInt16LE(15)
 const seen=new Map<string,string>()
 for(const [i,c] of clusters.entries()){
  const p=b.readUInt16LE(table+2*(256+i)),w=b.readUInt16LE(p),h=b.readUInt16LE(p+2)
  const raw=b.subarray(p,p+4+h)
  assert(w<=8&&h===14&&raw.equals(pixel(c)),name+' '+c)
  const key=raw.toString('hex')
  assert(!seen.has(key),name+' collision '+c+' '+seen.get(key))
  seen.set(key,c)
  if(fonts>1)continue
  const points:number[][]=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(b[p+4+y]&(128>>x))points.push([x,y])
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
  assert(points.length&&Math.max(...xs)<w-1)
  const label=[...c].map(v=>v.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' ')
  bounds.push({c,label,slot:256+i,w,h,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)})
  cells.push(`<g transform="translate(${i%10*126},${Math.floor(i/10)*106})"><path d="M2 14H123 M2 56H123" stroke="#9cb1bf"/><g transform="translate(${63-3*w} 2)">${points.map(([x,y])=>`<rect x="${x*6}" y="${y*6}" width="6" height="6"/>`).join('')}</g><text x="63" y="99" text-anchor="middle" font-size="9" font-family="monospace">${label}</text></g>`)
 }
}
assert.equal(fonts,31)
writeFileSync('glyphs.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="${Math.ceil(cells.length/10)*106}"><rect width="100%" height="100%" fill="#fff"/>${cells.join('')}</svg>`)
writeFileSync('bounds.json',JSON.stringify(bounds,null,2))
console.log({fonts,glyphs:cells.length,rows:targets.length})
import sharp from 'sharp'
await sharp('glyphs.svg').png().toFile('glyphs.png')
await sharp('glyphs.svg').resize(840).png().toFile('samples/review.png')
