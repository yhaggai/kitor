// Goliath's damaged display reverses individual words. Only the warning
// also reverses word order. Keep AGS padding and punctuation outside.
const backwards=new Set(['KNAHT UOY.','DENIUR.','Luferac eb.','TOOBER.','METSYS.','  KNAHT.','   UOY.'])
const segmenter=new Intl.Segmenter('he',{granularity:'grapheme'})
export function display(source:string,translation:string){
 if(source==="&480 DIPUTS SI OITAROH.")return translation.replace(/^[^ ]+ (.+)\.$/,(_,body:string)=>"&480 "+[...segmenter.segment(body)].reverse().map(x=>x.segment).join("")+".")
 if(!backwards.has(source))return translation
 const s=translation.replace(/[א-ת\u0591-\u05c7]+/gu,word=>[...segmenter.segment(word)].reverse().map(x=>x.segment).join(''))
 return source==='Luferac eb.'?s.replace(/^([^ ]+) ([^.]+)\.$/,'$2 $1.'):s
}
