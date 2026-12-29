import {compact} from "./kiosk.ts"
import {display} from './distortion.ts'
import {pointed} from './clusters.ts'
import {plain} from "./bitmap.ts"
const legacy=process.argv.includes("--plain")
const render=(s:string,id:string)=>compact.has(id)&&!legacy?Buffer.from(plain(s).toString("latin1")):legacy?plain(s):process.argv.includes('--pointed')?pointed(s):Buffer.from(s)
import {inspect} from './tra.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {catalog} from "./catalog.ts"
import assert from 'node:assert/strict'
const rows=catalog()
const {identity}=inspect(process.argv[2])
assert.equal(identity.readUInt32LE(),263302343)
function int(n:number){const b=Buffer.alloc(4);b.writeInt32LE(n);return b}
function field(b:Buffer){return Buffer.concat([int(b.length),b])}
function encode(b:Buffer){
 const key=Buffer.from('Avis Durgan')
 for(let i=0;i<b.length;i++) b[i]+=key[i%key.length]
 return field(b)
}
const dictionary=Buffer.concat([...rows.flatMap(([id,en,he,hex])=>{
 assert.equal(Buffer.from(hex,'hex').toString('latin1'),en,id)
 assert.equal(en.match(/^ *&\d+ */)?.[0],he.match(/^ *&\d+ */)?.[0],id)
 return [encode(Buffer.from(hex,'hex')),encode(render(display(en,he),id))]
}),Buffer.alloc(8)])
const options=Buffer.concat([int(1),field(Buffer.from('encoding')),field(Buffer.from(legacy?"":"utf-8"))])
const output=Buffer.concat([Buffer.from('AGSTranslation\0'),int(2),field(identity),int(1),field(dictionary),int(3),int(12),int(-1),int(-1),int(2),int(0),Buffer.from('ext_sopts'.padEnd(16,'\0')),int(options.length),int(0),options,int(-1),int(0)])
writeFileSync('Hebrew.tra',output)
const result=inspect('Hebrew.tra')
assert.deepEqual(result.keys,rows.map(r=>r[3]))
assert.deepEqual(result.targets,rows.map(r=>render(display(r[1],r[2]),r[0]).toString("hex")))
console.log('Verified',rows.length)
