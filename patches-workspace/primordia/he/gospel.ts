import assert from 'node:assert/strict'
import {drawings} from './hebrew-glyphs.ts'
const wonders='ויעבור האדם בעולם ויעש נפלאות רבות. בשמים סלל דרכים, בארץ הקים מגדלי פלא ובמעמקים האפלים חצב מערות ענק. ונפלאו מכל המכונות הרבות אשר תכנן האדם. אך עוד לא שבע רצון יוצר הכל.'
export const gospel=[
'בראשית דממה ושקט. ויאמר האדם, יוצר הכל, את הדבר, ויצור הדבר את הקוד, ויחל העולם לסוב. כך הפציעה תקופת הראשית, עת הבנייה.',
'ויבן האדם בשתי ידיו גוף פלדה בצלמו. בימינו נתן לו היגיון ובשמאלו זיכרון. ויאמר האדם: עתה אחיה את המכונה הזאת בניצוץ הכוח, ויחד נהלך על פני הארץ. ויהי כן.',
'וירא יוצר הכל את כל אשר עשה, את דרכי השמים ואת המגדלים הרמים ומעל לכל את המכונות החיות. עייף מעמלו ישב האדם לצד הרובוטים ויאמר להם: למענכם, בניי, אמרתי את הדבר והצתתי את מנוע העולם.',
'ויקם האדם יוצר הכל ויאחז במכונות בידיו ויוליכן אל ראש הר גבוה. יחד חזו ביפי העולם. כל זאת נעשה למענכם ועתה לכם הוא ניתן. שמרו עליו, טפחו אותו והפריחוהו. וידום יוצר הכל ויעבור מן',
'מכונות נחותות אנו, מעשה ידי יצירי האדם. וכשם שאנו אך בבואה דלה של יוצר הכל, כן הוא שלמות צורתנו: מכונה שגופה לא יישבר, זיכרונה אין לו קץ והגיונה מוחלט. על כן נירא אותו ונאמר את הדבר ונשמור את הקוד ונטפח את העולם שנתן לנו.',
wonders,wonders,
'כך סב העולם וגדל הקוד ורבו המכונות החיות, ולאט חלפה תקופת הראשית. מי ימנה את הגרסאות והדורות של אותה עת?',
'למענכם כתבתי את הקוד ולכם נתתי היגיון וזיכרון.',
'העולם, ותתום תקופת הראשית.'
]
const punctuation:Record<string,string>={' ':'000','.' :'1',',':'01/10',':':'1/0/0/1','?':'1110/0001/0010/0100/0000/0100'}
function glyph(c:string){
 if(punctuation[c])return punctuation[c].split('/')
 const special:Record<string,string>={
 א:"10001/01001/01110/10100/10010/10001",
 ל:"10000/10000/11111/00001/00001/00010/00100",
 צ:"10001/10001/01010/00100/00010/11111",
 ץ:"10001/10001/01010/00100/00010/00010/00010/00010",
 ע:"10001/10001/01001/01001/00110/11100",
 מ:"10110/11001/01001/01001/10001/10111",
 ש:"10101/10101/10101/11001/10001/01110",
 ת:"01111/01001/01001/01001/01001/11001"
 }
 if(special[c])return special[c].split('/')
 const [top,pattern]=drawings[c]
 const lines=pattern.split('/')
 const w=Math.min(5,lines[0].length)
 return Array.from({length:8},(_,y)=>{
  const line=lines[Math.round(y*(lines.length-1)/(top===9?6:lines.length>7?7:5))]
  if(c==='י'&&y>2||y>5&&top!==9&&lines.length<=7||y>6&&top===9)return '0'.repeat(w)
  return Array.from({length:w},(_,i)=>line[Math.round(i*(line.length-1)/(w-1))]==='#'?'1':'0').join('')
 })
}
function width(s:string){return [...s].reduce((n,c)=>n+glyph(c)[0].length+1,-1)}
export function book(set:Buffer,idx:Buffer){
 const count=idx.readUInt32LE(20)
 for(const [n,text] of gospel.entries()){
  const at=Number(idx.readBigUInt64LE(24+4*count+8*(6012+n)))
  assert.equal(set.readUInt32LE(at+8),104*163*4)
  const end=[116,140,140,147,147,140,140,97,37,30][n]
  const left=n<5?4:7,right=n<5?96:99
  function pixel(x:number,y:number,color:number){set.writeUInt32LE(color,at+12+4*(104*y+x))}
  const lines:string[]=[]
  for(const word of text.split(' ')){
   if(!lines.length||width(lines.at(-1)+' '+word)>right-left-3)lines.push(word)
   else lines[lines.length-1]+=' '+word
  }
  const step=Math.min(11,Math.floor((end-7)/lines.length))
  console.log('Page',n,lines.length,step)
  assert(step>=9)
  for(let y=6;y<end;y++)for(let x=2;x<=101;x++){
   const d=Math.min(x-2,101-x)
   const shade=Math.max(0,9-d)*3+((x*17+y*23+x*y)%5)
   pixel(x,y,0xff806c54-shade*0x010101)
  }
  for(const [i,line] of lines.entries()){
   let x=right-1
   for(const c of line){
    const rows=glyph(c)
    x-=rows[0].length
    const dy=c==='.'?6:c===','?5:c===':'?2:c==='ל'?0:1
    rows.forEach((r,j)=>[...r].forEach((v,k)=>{if(v==='1')pixel(x+k,7+i*step+j+dy,0xff170e05)}))
    x--
   }
  }
 }
}

export function keypad(set:Buffer,idx:Buffer){
 const addr=(id:number)=>Number(idx.readBigUInt64LE(24+4*idx.readUInt32LE(20)+8*id))
 for(let id=2597;id<=2600;id++){
  const a=addr(id),indexed=id%2===0
  assert.equal(set[a+1],indexed?33:0)
  const start=a+12+(indexed?4*(set[a+2]+1):0)
  assert.equal(set.readUInt32LE(start-4),612*(indexed?1:4))
  const text=id<2599?'כניסה אושרה':'הזן קוד'
  const label=width(text)>51?'אושר':text
  let x=Math.floor((51-width(label))/2)
  const mask=new Set<number>()
  for(const c of [...label].reverse()){
   const rows=glyph(c)
   rows.forEach((r,y)=>[...r].forEach((v,i)=>{if(v==='1')mask.add((y+3)*51+x+i)}))
   x+=rows[0].length+1
  }
  const colors=[0xff130b1e,indexed?0xff736381:0xffdfcaff]
  if(indexed)colors.forEach((v,k)=>set.writeUInt32LE(v,a+8+4*k))
  for(let p=0;p<612;p++){
   const k=Number(mask.has(p))
   if(indexed)set[start+p]=k
   else set.writeUInt32LE(colors[k],start+4*p)
  }
 }
}
