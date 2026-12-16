import assert from "node:assert/strict";
import test from "node:test";
import { checkMarks } from "./niqqud.ts";

test("accept shuruk, final mappiq, shin, sin and protected tokens", () => {
  checkMarks("sample", "&11 שֶׁלָּהּ מִשְׂחָק רוּחַ [$HERONAME");
});
test("flag detached marks, repeated vowels, conflicting dots and stray dagesh", () => {
  for (const word of [" א ַ", "כּּ", "כִָ", "שׁׂ", "שַ", "דׁ", "רָּ", "חּוֹ"]) {
    assert.throws(() => checkMarks("bad", word), /bad/);
  }
});
