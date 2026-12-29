import {test} from 'node:test'
import assert from 'node:assert/strict'
import {combine} from './universal.ts'
function fixture(platform:string,archive:string){
 const files=['ENGV.tmp',archive,'acsetup.cfg','Hebrew.tra'].map((path,i)=>({
  path,source:{path:'payload/'+i,sha256:'a'.repeat(64),input:i===1?archive:undefined}
 }))
 return {scummvm_id:'primordia',language:'he',platforms:{[platform]:{files}}}
}
test('combined manifest retains both archive paths and reconstruction inputs',()=>{
 const result=combine(fixture('windows','Primordia.ags'),fixture('osx','ac2game.dat'))
 assert.equal(result.platforms.windows.files[1].source.input,'Primordia.ags')
 assert.equal(result.platforms.osx.files[1].path,'ac2game.dat')
})
test('a stale translation or incorrect archive cannot enter a combined package',()=>{
 const win=fixture('windows','Primordia.ags')
 assert.throws(()=>combine(win,fixture('osx','Primordia.ags')))
 const mac=fixture('osx','ac2game.dat')
 mac.platforms.osx.files[3].source.sha256='b'.repeat(64)
 assert.throws(()=>combine(win,mac))
})
