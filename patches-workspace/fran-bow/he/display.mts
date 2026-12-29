import { readFileSync } from "node:fs";

// Fully pointed words are the keys so homographs can have different display spellings.
const words: Record<string, string> = JSON.parse(readFileSync("display-words.json", "utf8"));
const marks = /[\u0591-\u05bd\u05bf\u05c1-\u05c7]/gu;
export function gameText(source: string) {
  return source.replace(
    /[א-ת\u0591-\u05bd\u05bf\u05c1-\u05c7׳]+/gu,
    (word: string, index: number) => {
      const plain = word.replace(marks, "");
      if (plain === word && !/^[א-ת]׳?$/.test(word))
        throw Error("Missing source niqqud in " + word);
      if (
        word.normalize() === "בּוֹ".normalize() &&
        source.slice(0, index).normalize().endsWith("פְרָאן ".normalize())
      )
        return word;
      // A qubbutz becomes a consonant followed by vav in ordinary unpointed spelling.
      // Explicit spellings (including pointed names) take priority.
      return words[word.normalize("NFC")] ?? word.replaceAll("ֻ", "ו").replace(marks, "");
    }
  );
}
