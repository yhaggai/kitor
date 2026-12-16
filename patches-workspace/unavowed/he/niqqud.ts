import assert from "node:assert/strict";

// Structural checks only. These rules reflect the modern Hebrew used in
// this game's catalog. They do not infer vowels or assess word meaning.
export function checkMarks(id: string, text: string) {
  assert(!/(?:^|[^א-ת\p{M}])\p{M}/u.test(text), id + " detached combining mark");
  for (const [cluster, letter, marks] of text.matchAll(/([א-ת])(\p{M}*)/gu)) {
    if (!marks && letter !== "ש") continue;
    const label = id + " " + cluster;
    assert.equal(new Set(marks).size, marks.length, label + " repeated mark");
    assert((marks.match(/[\u05b0-\u05bb\u05c7]/gu) ?? []).length <= 1, label + " multiple vowels");
    assert.equal(
      (marks.match(/[ׁׂ]/gu) ?? []).length,
      letter === "ש" ? 1 : 0,
      label + " shin/sin dot"
    );
    assert(!(/[אחרע]/u.test(letter) && marks.includes("ּ")), label + " unexpected dagesh");
  }
}
