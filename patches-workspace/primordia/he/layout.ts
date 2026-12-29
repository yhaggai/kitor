import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
export function layout(input:Buffer){
 const input_sha256=createHash('sha256').update(input).digest('hex')
 assert.equal(input_sha256,'bd7d33f6d6ff02a1876fd00a2b37531fd91aa37da2d6fb3ad45392b4a464f0d3')
 const lines=input.toString('ascii').split('\r\n')
 const operations:({offset:number,length:number}|{hex:string})[]=[]
 let cursor=0
 for(const [index,values] of [[960,'37,42,152,110,7'],[2160,'99,40,121,18,7']] as const){
  assert.equal(lines.slice(index,index+5).join(','),values)
  const pos=lines.slice(0,index+4).join('\r\n').length+2
  operations.push({offset:cursor,length:pos-cursor},{hex:'3134'})
  cursor=pos+1
 }
 operations.push({offset:cursor,length:input.length-cursor})
 const data=Buffer.concat(operations.map(op=>'hex' in op?Buffer.from(op.hex,'hex'):input.subarray(op.offset,op.offset+op.length)))
 lines[964]=lines[2164]='14'
 assert.equal(data.toString(),lines.join('\r\n'))
 const delta=Buffer.from(JSON.stringify({schema_version:1,input_sha256,output_size:data.length,operations})+'\n')
 return {delta,data}
}
if(import.meta.main)writeFileSync('local-play/Primordia.app/Contents/Resources/ENGV.tmp',layout(readFileSync(join(process.argv[2],'ENGV.tmp'))).data)
