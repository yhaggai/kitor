import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export function edition(root:string){
 assert.equal(readFileSync(join(root,'steam_appid.txt'),'utf8').trim(),'227000')
 if(process.argv[3]==='--windows'){
  const exe=readFileSync(join(root,'Primordia.exe'))
  assert.equal(createHash('sha256').update(exe).digest('hex'),'c72898cc26fba02ff39a5ae77237ee71f4e65f88458d9d642787f6c9042eaa0c')
  return {platform:'windows',archive:'Primordia.ags'} as const
 }
 assert.equal(process.argv[3],undefined)
 return {platform:'osx',archive:'ac2game.dat'} as const
}
