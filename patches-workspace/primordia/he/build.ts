import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync,realpathSync,lstatSync,existsSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {edition} from './edition.ts'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
assert(process.argv[2],'Pass the clean Steam Resources directory')
const root=realpathSync(process.argv[2])
const input=join(root,edition(root).archive)
assert.equal(createHash('sha256').update(readFileSync(input)).digest('hex'),'fa3eef90277fa9c918ea6f53e8edc47810361d16544eb1d3f80cef1b2d2346be')
const dest='local-play/Primordia.app/Contents/Resources'
mkdirSync(dest,{recursive:true})
mkdirSync('samples',{recursive:true})
assert.equal(realpathSync(dest),resolve(dest))
assert.notEqual(realpathSync(dest),root)
for(const name of ['ac2game.dat','Hebrew.tra','ENGV.tmp']){
 const p=join(dest,name)
 if(existsSync(p))assert(lstatSync(p).isFile()&&lstatSync(p).nlink===1)
}
function run(file:string,...args:string[]){
 execFileSync(process.execPath,[file+'.ts',...args],{stdio:'inherit'})
}
run('master')
run('catalog')
run('archive',input)
run('prototype',join(root,'German.tra'),'--pointed')
run('check')
run('bitmap',input,'--pointed')
run('layout',root)
copyFileSync('Hebrew.tra',join(dest,'Hebrew.tra'))
for(const tool of ['audit','pda-width','caption-width','achievement-width','kiosk-width','kiosk-clues','comparison','coverage'])run(tool)
run('package',root,...process.argv.slice(3))
