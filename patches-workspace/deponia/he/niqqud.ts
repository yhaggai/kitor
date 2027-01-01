// Keep punctuation (including maqaf, paseq, sof pasuq and geresh) and all letters.
export const unpoint = (text: string) =>
  text.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\ufb1e]/gu, "");

// Reviewed against glossary.tsv. Require the English referent as well as a
// whole Hebrew word, so e.g. a common noun cannot trigger a name by substring.
// Each guide is a subset of the source marks, never a spelling correction.
const guides: [RegExp, string][] = [
  [/\bDeponia\b/i, "דֶפּוֹניה"],
  [/\bRufus\b/i, "רוּפוּס"],
  [/\bGoal\b/i, "גוֹל"],
  [/\bCletus\b/i, "קלִיטוּס"],
  [/\bUlysses\b/i, "יוּלִיסִיז"],
  [/\bOrganon\b/i, "אוֹרגָנוֹן"],
  [/\bArgus\b/i, "אַרגוּס"],
  [/\bElysium\b/i, "אֶלִיזיוּם"],
  [/\bHannek\b/i, "הַנֶק"],
  [/\bWenzel\b/i, "וֶנזֶל"],
  [/\bBozo\b/i, "בּוֹזוֹ"],
  [/\bGizmo\b/i, "גִיזמוֹ"],
  [/\bLonzo\b/i, "לוֹנזוֹ"],
  [/\bLotek\b/i, "לוֹטֶק"],
  [/\bMicek\b/i, "מִיצֶ׳ק"],
  [/\bAvial\b/i, "אֵיוִיאָלי"],
  [/\bBi-Nausal\b/i, "בַּי־נוֹזִיאָלי"],
  // A press (machine), not the verb, and a cursor, not an instruction to mark.
  [/\bpress\b/i, "מַכבֵּשׁ"],
  [/\bcursor\b/i, "סַמָּן"],
  // The opening song says “with courage”, not “with a goat”.
  [/\bcourage\b/i, "בעֹז"],
];
const readings = new Map(guides.map(([context, guide]) => [unpoint(guide), { context, guide }]));
const letters = /[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]*/gu;

function guideWord(word: string, english: string) {
  const bare = unpoint(word);
  for (let i = 0; i <= 2; i++) {
    if (!/^[ובכלמשה]*$/.test(bare.slice(0, i))) break;
    const entry = readings.get(bare.slice(i));
    if (!entry || !entry.context.test(english)) continue;
    const wanted = (bare.slice(0, i) + entry.guide).match(letters) ?? [];
    let n = 0;
    return word.replace(letters, (cluster) => {
      const keep = wanted[n++] ?? "";
      return [...cluster].filter((c, j) => j === 0 || keep.includes(c)).join("");
    });
  }
  return bare;
}

export function selective(text: string, english: string) {
  return text.replace(
    /<[^>]*>|\{[^}]*\}|[א-ת\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\ufb1e]+(?:[׳־][א-ת\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\ufb1e]+)*/gu,
    (word) => (word.startsWith("<") || word.startsWith("{") ? word : guideWord(word, english))
  );
}
