import assert from 'node:assert/strict'
import {inspect} from './tra.ts'
const {keys,targets}=inspect('Hebrew.tra')
function page(prefix:string){
 const i=keys.findIndex(k=>Buffer.from(k,'hex').toString('latin1').startsWith(prefix))
 assert(i>=0,prefix)
 return Buffer.from(targets[i],'hex').toString().split('[').map(line=>[...line].reverse().join(''))
}
assert(page('WELCOME[The Robot').includes('MEMORIOUS MANBUILT.'))
assert(page('MEMORIOUS MANBUILT[').join('').includes('OBLIQUE'))
assert(page('OBLIQUE[').join('').includes('Redlien'))
assert.equal(page('REDLINE[').slice(2).map(s=>s.at(-1)).join(''),'ART')
assert(page('ART[').join('').includes('"created"'))
assert(page('CREATING lies [')[0].includes('CREATING lies'))
const code=page('LIES[').at(-1)!
assert.equal(code,'5:l9:3:l:l6:5')
assert.equal(code.replaceAll('l','1').split(':').map(n=>String.fromCharCode(+n+64)).join(''),'ESCAPE')
assert.equal(page('ESCAPE[').slice(1).map(s=>[...s].reverse().join('')).join('').replace(/[^A-Z]/g,''),'FIRSTLETTERS')
assert.equal(['OBLIQUE','Redlien','ART','created','lies','ESCAPE'].map(s=>s[0]).join('').toUpperCase(),'ORACLE')
assert(page('S.C.R.A.P.E.R.[')[0]==='S.C.R.A.P.E.R.')
console.log('Kiosk clues verified in compiled text')
