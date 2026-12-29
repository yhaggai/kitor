import {creditLine,creditNames} from './latin.ts'
import {readFileSync} from 'node:fs'
import {parse} from 'csv-parse/sync'
import {inspect} from './tra.ts'
import {clusters} from './clusters.ts'
import assert from 'node:assert/strict'
const rows=(parse(readFileSync('primordia.csv')) as string[][]).slice(1).filter(r=>r[2])
const {keys,targets}=inspect('Hebrew.tra')
assert.equal(rows.length,keys.length)
function identifiers(text:string){
 if(creditLine.test(text)||/^\d+(?: +\d+)+$/.test(text))return [text]
 return text.match(new RegExp(creditNames.source+"|"+/[A-Za-z0-9]+(?:[.,:+/-][A-Za-z0-9]+)*(?:\([A-Za-z0-9]+\))*/.source,"g"))??[]
}
for(const [i,[id,en,he,hex]] of rows.entries()){
 assert.equal(keys[i],hex)
 const tokens=/^ *&\d+|%[ds]|\d+|\*|\[BLANK\]|\[|\]/g
 assert.deepEqual(he.match(tokens),en.match(tokens),id)
 const text=Buffer.from(targets[i],'hex').toString('utf8')
 const prefix=text.match(/^ *&\d+ */)?.[0]??''
 const simulated=[...text.slice(prefix.length)].reverse().map(s=>clusters[s.charCodeAt(0)-256]??s).join('')
 if(en.startsWith("2 3 5 7 11 13 17 19[")){assert.equal(text.split("[").map(s=>[...s].reverse().join("")).join("["),en);continue}
 if(/^<.*>$/.test(en.slice(prefix.length).trim())){
  assert.match(he.slice(prefix.length).trim(),/^<.*>$/,id)
  assert.match(simulated.trim(),/^<.*>$/,id)
 }
 if(en.includes('version .7'))assert(simulated.includes('.7 '),id)
 assert.deepEqual(identifiers(simulated),identifiers(he.slice(prefix.length)).reverse(),id)
}
console.log(rows.length,'rows with matching tokens and numeric runs')
