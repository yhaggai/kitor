import assert from "node:assert/strict";

export function validateLine(key: string, english: string, hebrew: string) {
  const controls = /<[^>]+>|\{[^}]+\}|\\[Nnh]|%[sd]|\d+|\r?\n/g;
  const source = english.match(controls) ?? [];
  assert.deepEqual(hebrew.match(controls) ?? [], source, key + " changed protected tokens");
  const speechOnly =
    !english &&
    /^text\/(?:75349\/572920|75350\/572927|75352\/572943|75353\/572950|75355\/572966|75356\/572973)$/.test(
      key
    );
  const controlOnly = english.split(controls).every((part) => !part.trim());
  if (!speechOnly && controlOnly) {
    assert.equal(hebrew, english, key + " is a control-only record");
    return;
  }
  assert(
    /[א-ת]/.test(hebrew) && /[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/.test(hebrew),
    key + " needs pointed Hebrew"
  );
  // Inspect decomposed graphemes without rewriting the authored text.
  const pointed = hebrew.normalize("NFD");
  assert(
    !/(?:^|[^א-ת\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7])[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/u.test(
      pointed
    ),
    key + " has a detached mark"
  );
  for (const match of pointed.matchAll(/([א-ת])([\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*)/gu)) {
    const marks = match[2]!;
    assert.equal(new Set(marks).size, marks.length, key + " has a repeated mark");
    assert(
      (marks.match(/[\u05b0-\u05bb\u05c7]/gu) ?? []).length <= 1,
      key + " has conflicting vowels"
    );
    assert.equal(
      (marks.match(/[\u05c1\u05c2]/gu) ?? []).length,
      match[1] === "ש" ? 1 : 0,
      key + " has a missing or misplaced shin or sin dot"
    );
  }
}
