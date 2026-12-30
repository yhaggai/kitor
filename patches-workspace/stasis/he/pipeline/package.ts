import {render} from './render.ts'
import {execFileSync} from 'node:child_process'
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,utimesSync,copyFileSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {pristine,builds} from '../editions.ts'
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex')
const num=(n:number)=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b}
const bz=(input:Buffer)=>execFileSync('bzip2',['-9c'],{input,maxBuffer:32*1024*1024})
function diff(old:Buffer,out:Buffer){
 const delta=Buffer.from(out)
 for(let i=0;i<Math.min(old.length,out.length);i++)delta[i]=out[i]!-old[i]!
 const ctrl=bz(Buffer.concat([num(out.length),num(0),num(0)]))
 const block=bz(delta)
 return Buffer.concat([Buffer.from('BSDIFF40'),num(ctrl.length),num(block.length),num(out.length),ctrl,block,bz(Buffer.alloc(0))])
}
const base=resolve('staged.local'),root=mkdtempSync(join(base,'package-'))
const version='0.1.21',filename='stasis-he-'+version+'.zip'
const paths:string[]=[]
function put(path:string,b:Buffer){
 const file=join(root,path)
 mkdirSync(dirname(file),{recursive:true});write(file,b,{flag:'wx',mode:0o644})
 utimesSync(file,946684800,946684800);paths.push(path)
 return {path,sha256:hash(b)}
}
const platforms:Record<string,unknown>={}
for(const edition of ['mac','win'] as const){
 const {file,edition:actual}=pristine(join(process.argv[2]!,edition+'.vis'))
 assert.equal(actual,edition)
 const candidate=read(join(base,edition,'selectable.vis'))
 const {out,tiles}=render(candidate,edition)
 const path='Stasis.vis'
 const files:unknown[]=[{path,operation:'modify',original_sha256:hash(file),installed_sha256:hash(out),source:{kind:'bsdiff',input:path,...put(edition+'.bsdiff',diff(file,out))}}]
 for(const [name,data] of tiles){
  const path='kitorIL/'+name
  files.push({path,operation:'create',installed_sha256:hash(data),source:{kind:'copy',...(edition==='mac'?put(path,data):{path,sha256:hash(data)})}})
 }
 platforms[edition==='mac'?'osx':'windows']={files}
 console.log(edition,files.length,hash(out))
}
put('patch.json',Buffer.from(JSON.stringify({schema_version:1,release_revision:1,scummvm_id:'stasis',language:'he',version,filename,platforms},null,2)+'\n'))
execFileSync('zip',['-Xq',filename,...paths.sort()],{cwd:root,env:{...process.env,TZ:'UTC'}})
const zip=read(join(root,filename))
copyFileSync(join(root,filename),join(base,filename))
console.log(filename,zip.length,hash(zip))
