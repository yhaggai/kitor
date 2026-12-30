import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dict=JSON.parse(readFileSync(new URL('../nikud/names.json',import.meta.url),'utf8')) as Record<string,{he:string,aliases?:string[]}>
const marks=/[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/gu
export const plain=(s:string)=>s.replace(marks,'')
const tokens=/[א-ת\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7׳״'’]+/gu
const stem=(s:string)=>plain(s).replace(/[׳״'’]/gu,'')
const keys=(s:string)=>s.toLowerCase().replace(/['’‘]s\b/gu,'').replace(/['’‘]/gu,'').replace(/doc-mate/gu,'docmate').split(/[^a-zÀ-ž]+/u)
// Verify the authored vowels as well as the spelling. Never infer new marks.
// The initial dagesh can change under a prefix. Other punctuation stays intact.
const shape=(s:string)=>s.normalize('NFD').replace(/[׳״'’]/gu,'').replace(/^([א-ת][\u05b0-\u05bb]*)\u05bc/u,'$1')
const forms=new Set<string>()
const names=new Map<string,Set<string>>()
for(const [title,n] of Object.entries(dict)){
 const english=[...keys(title),...keys((n.aliases??[]).join(' '))].filter(k=>k.length>=2)
 for(const word of [n.he,...(n.aliases??[])].join(' ').match(tokens)??[]){
  const k=stem(word)
  if(k.length<2||['דר','השלישי','סר'].includes(k))continue
  forms.add(shape(word))
  if(!names.has(k))names.set(k,new Set())
  for(const e of english.filter(t=>!['dr','sir','de','van','al'].includes(t)))names.get(k)!.add(e)
 }
}
// Context-scoped source variants and cast names missing from the main dictionary.
const extra:Record<string,string[]>={
 גימס:['james'],אנדרה:['andre'],מורואה:['maurois'],דניקה:['danica'],גופיטר:['jupiter'],צלסי:['chelsea'],
 טיטאן:['titan'],פרנסיס:['francis'],סקוטי:['scotty'],אנגרסיה:['engracia'],גרונד:['gerund'],גאד:['judd'],
 תאודור:['theodore'],תמי:['tammy'],מלון:['malone'],תאו:['theo'],שיקספיר:['shakespeare'],לאנה:['lana'],
 אספנזה:['espenza'],פנגיאה:['pangaea','pangaean'],גנר:['jenner'],גאי:['fawkes'],פוקס:['fawkes'],סטוקלי:['stokely'],
 אריאן:['arrian'],סנצס:['sanchez'],פלאוטול:['ploughtole'],אוזימנדיאס:['ozymandias'],
 טמפה:['tampa'],מיזורי:['missouri'],בלקסטאר:['blackstar'],רומא:['rome'],סידני:['sydney'],מוצרט:['mozart'],
 פרנקנשטין:['frankenstein'],סטפן:['stefan'],מגי:['maggy'],סורינם:['surinam'],שיקגו:['chicago'],
 איזקסון:['isaacson'],מיסיסיפי:['mississippi'],פלורידה:['florida'],סטיב:['steve'],
 סימונס:['simmons'],גוקה:['jukka'],אל:['rajcoopar'],ראגקופר:['rajcoopar'],אקיזה:['azika'],גון:['johns'],קרל:['carl'],סיגן:['sagan'],אינשטין:['einstein'],ברידפונד:['bridepond'],הוקינג:['hawking'],קיין:['cane'],יורי:['yuri'],לאונוב:['leonov'],סנדי:['sandy'],רובין:['robin'],יהודה:['judas']}
for(const [k,terms] of Object.entries(extra))names.set(k,new Set([...(names.get(k)??[]),...terms]))
// These spellings also occur as ordinary Hebrew words in the same catalog.
const guarded=new Map(['תָּמִי','מָלוֹן','תֵאוֹ','גַּאי'].map(w=>[stem(w),shape(w)]))
export function renderNames(s:string,english:string,id:string){
 const context=new Set(keys(english))
 const result=s.replace(tokens,(word,offset:number)=>{
  const bare=stem(word)
  const chars=[...word.matchAll(/[א-ת]/gu)]
  for(let i=0;i<=Math.min(3,chars.length-2);i++){
   if(i&&!/^[וכמהשלב]+$/u.test(bare.slice(0,i)))break
   const k=bare.slice(i),terms=names.get(k)
   if(!terms)continue
   if((k==='ריק'&&i>1)||bare==='הגאי')continue
   const at=chars[i]!.index!
   const form=shape(word.slice(at))
   if(guarded.has(k)&&guarded.get(k)!==form)continue
   const selected=forms.has(form)||(!['גון','אל','קיין'].includes(k)&&extra[k]?.some(t=>context.has(t)))
   const compound=k!=='אל'||plain(s.slice(offset+word.length,offset+word.length+23)).startsWith('־ראג׳קופר')
   if(selected&&compound&&[...terms].some(t=>context.has(t))){
    return plain(word.slice(0,at))+word.slice(at)
   }
  }
  return plain(word)
 })
 assert.equal(plain(result),plain(s),id)
 assert(!/(?<![א-ת\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7])[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/u.test(result),id+' detached mark')
 return result
}
