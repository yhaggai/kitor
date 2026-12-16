import assert from "node:assert/strict";
import test from "node:test";
import { clusters, journalLayout, visualClusters } from "./rtl.ts";

test("dialog 21.5 retains the thousands separator and digit order", () => {
  assert.equal(clusters("בְּעֵרֶךְ 10,000 ווֹלְט.").reverse().join(""), ".טלְוֹו 10,000 ךְרֶעֵבְּ");
});
test("a comma after a grouped amount stays separate", () => {
  assert.deepEqual(clusters("1,000,000.25, 3:15pm"), ["1,000,000.25", ",", " ", "3:15pm"]);
});
test("keep pointed letters and AGS substitutions whole", () => {
  assert.deepEqual(clusters("שָּׁ $HERONAME %02d"), ["שָּׁ", " ", "$HERONAME", " ", "%02d"]);
});
test("numbered companion tokens survive visual reversal", () => {
  assert.equal(clusters("$FRIEND1, $FRIEND2!").reverse().join(""), "!$FRIEND2 ,$FRIEND1");
  assert.deepEqual(clusters("$HIMHER2 $l_HESHE"), ["$HIMHER2", " ", "$l_HESHE"]);
});
test("the grocer receipt keeps its dollar amount together", () => {
  assert.equal(clusters("$12.73.").reverse().join(""), ".$12.73");
});
test("the leather clue keeps its initials and pause inside the quotes", () => {
  assert.equal(clusters('מָה עִם "A.F."?').reverse().join(""), '?"A.F." םעִ המָ');
  assert.equal(clusters('"A.F..."').reverse().join(""), '"A.F..."');
  assert.deepEqual(clusters("A.F.txt"), ["A.F.txt"]);
});

test("journal joins separate independently reversed fragments only in visual mode", () => {
  for (const id of ["game28.dta.643364", "game28.dta.643468", "game28.dta.666592"]) {
    const text = "23[הִיא אָמְרָה לִי... ";
    assert.equal(journalLayout(id, text, false), "23[הִיא אָמְרָה לִי...[");
    assert.equal(journalLayout(id, text, true), text);
    assert.throws(() => journalLayout(id, text.trimEnd(), false), /separator/);
  }
  assert.equal(journalLayout("game28.dta.643574", "א ב ", false), "א ב ");
});

test("Jess keeps the right margin and Art's license plate reads left to right", () => {
  const pad = " ".repeat(20);
  assert.equal(visualClusters("דֵּיינָה." + pad).join(""), ".הנָיידֵּ" + pad);
  assert.equal(visualClusters('לוּחִית "ART-R8".').join(""), '."ART-R8" תיחִוּל');
  assert.equal(visualClusters(" לִי ").join(""), " ילִ ");
});

test("storage keycard keeps its company initials and unit number readable", () => {
  assert.equal(visualClusters("מַחְסְנֵי J&M: 102").join(""), "102 :J&M ינֵסְחְמַ");
});

test("Gloria's reply preserves the emoticon without splitting clock times", () => {
  assert.equal(visualClusters("חָה. :p").join(""), ":p .החָ");
  assert.deepEqual(clusters("9:15pm :please"), ["9:15pm", " ", ":", "please"]);
});
test("technical identifiers in AGS warnings retain their spelling and punctuation", () => {
  assert.equal(visualClusters("אֶת CREDIT_MAX_LINES.").join(""), ".CREDIT_MAX_LINES תאֶ");
  assert.equal(visualClusters("Timer.asc: זְמַן").join(""), "ןמַזְ :Timer.asc");
});
