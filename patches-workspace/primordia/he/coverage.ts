import {germanAlternates} from './language-variants.ts'
import fs from 'node:fs'
import {parse} from 'csv-parse/sync'
const rows=(parse(fs.readFileSync('primordia.csv')) as string[][]).slice(1)
const scenes=fs.readFileSync('scenes.jsonl','utf8').trim().split('\n').map(s=>JSON.parse(s) as {name:string,key:string,id?:string})
const rooms=new Map<string,Set<string>>()
const translated=new Set(rows.filter(r=>r[2]).map(r=>r[0]))
const unmatched=[]
for(const {name,key,id} of scenes){
 if(!/^ *&\d+ /.test(key))continue
 if(!id){unmatched.push({name,key});continue}
 if(germanAlternates.has(id))continue
 const ids=rooms.get(name)??new Set()
 ids.add(id)
 rooms.set(name,ids)
}
const coverage=Array.from(rooms,([file,ids])=>({file,spokenKeys:ids.size,drafted:[...ids].filter(id=>translated.has(id)).length}))
const summary={dictionaryUnion:rows.length,drafted:translated.size,voicedDrafts:rows.filter(r=>r[2]&&/^ *&\d+ /.test(r[1])).length,unmatchedCandidates:unmatched.length}
fs.writeFileSync('coverage.json',JSON.stringify({summary,coverage,unmatched,germanAlternates:[...germanAlternates]},null,2)+'\n')
console.log(summary,coverage.filter(s=>s.spokenKeys===s.drafted))
