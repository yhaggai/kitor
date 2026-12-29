import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

type Plan={files:{path:string,source:{path:string,sha256:string,input?:string}}[]}
type Candidate={scummvm_id:string,language:string,platforms:Record<string,Plan>}

export function combine(win:Candidate,mac:Candidate){
 const {platforms:w,...meta}=win
 const {platforms:m,...other}=mac
 assert.deepEqual(meta,other)
 assert.equal(meta.scummvm_id,'primordia')
 assert.equal(meta.language,'he')
 assert.deepEqual(Object.keys(w),['windows'])
 assert.deepEqual(Object.keys(m),['osx'])
 const normalize=(plan:Plan,archive:string)=>{
  assert.deepEqual(plan.files.map(f=>f.path),['ENGV.tmp',archive,'acsetup.cfg','Hebrew.tra'])
  assert.equal(plan.files[1].source.input,archive)
  const copy=structuredClone(plan)
  copy.files[1].path=copy.files[1].source.input='archive'
  return copy
 }
 assert.deepEqual(normalize(w.windows,'Primordia.ags'),normalize(m.osx,'ac2game.dat'),
  'Rebuild both platform candidates from the same catalog and verified Steam editions')
 return {...meta,platforms:{windows:w.windows,osx:m.osx}}
}
if(import.meta.main){
 const load=(name:string)=>JSON.parse(readFileSync('patch.'+name+'.candidate.json','utf8'))
 const manifest=combine(load('windows'),load('osx'))
 for(const {source} of manifest.platforms.windows.files){
  assert(/^payload\/(archive\.json|layout\.json|Hebrew\.tra|acsetup\.cfg)$/.test(source.path))
  assert.equal(createHash('sha256').update(readFileSync(source.path)).digest('hex'),source.sha256)
 }
 writeFileSync('patch.universal.candidate.json',JSON.stringify(manifest,null,2)+'\n')
}
