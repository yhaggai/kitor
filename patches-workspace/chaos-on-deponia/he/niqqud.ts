// Keep only authored marks. Each rule uses the English sense and the Hebrew
// spelling together. Letter positions (zero based) exclude attached prefixes.
// Pronunciations follow the Chaos subtitle glossary and its listening notes.
const marks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu;
export const unpointed = (text: string) => text.replace(marks, "");
const readings: [RegExp, string, number[]][] = [
  [/\bRufus\b/i, "רופוס", [1,3]], [/\bGoal\b/, "גול", [1]],
  [/\bHinkle\b/i, "הינקל", [0,3]], [/\bBozo\b/, "בוזו", [1,3]],
  [/\bCletus\b/i, "קליטוס", [0,1,4]], [/\bUlysses\b/i, "יוליסיז", [1,2,4]],
  [/\bArgus\b/i, "ארגוס", [0,3]], [/\bOrganons?\b/i, "אורגנון", [1,3,5]],
  [/\bElysium\b/i, "אליזיום", [0,3,5]], [/\bElysium\b/i, "אליסיום", [0,3,5]],
  [/\bSeagull\b/, "סיגל", [0,2]], [/\bDonna\b/, "דונה", [1]],
  [/\bDeponia\b/i, "דפוניה", [0,1,2]], [/\bWenzel\b/i, "ונזל", [0,2]],
  [/\bKuvaq\b/i, "קובאק", [1,2]], [/\bGarlef\b/i, "גרלף", [0,2]],
  [/\bGizmo\b/i, "גיזמו", [0,4]], [/\bFishbert\b/i, "דגברט", [0,2]],
  [/\bSatinav\b/i, "סטינב", [0,1,3]], [/\bBudwin\b/i, "בדווין", [0,3]],
  [/\bPorta Fisco\b/i, "פיסקו", [0,4]], [/\bFrankenfish\b/i, "פרנקנדג", [1,3,5]],
  [/\bBataka\b/i, "בטקת", [0,1,2]], [/\bcathode\b/i, "קתודה", [0,2]],
  // דיג can mean the fisherman or the activity. שלט can mean a sign.
  [/\b(?:trawler|fishing|landing net)\b/i, "דיג", [0]],
  [/\bremote\b/i, "שלט", [0,1]],
  // The French retort in 106245, not the Hebrew conjunction או.
  [/\bAu contraire\b/i, "קונטרר", [1,4]],
];

export function selective(text:string, english:string) {
  const rules = readings.filter(([sense])=>sense.test(english));
  return text.replace(/[א-ת\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+/gu, token => {
    const letters = unpointed(token);
    for (const [,word,keep] of rules) {
      const prefix = letters.length-word.length;
      if (!letters.endsWith(word) || !/^[ובכלמהש]{0,2}$/u.test(letters.slice(0,prefix))) continue;
      let i = -1;
      return Array.from(token).filter(c=>{
        if (/[א-ת]/u.test(c)) { i++; return true; }
        return keep.includes(i-prefix);
      }).join("");
    }
    return letters;
  });
}
