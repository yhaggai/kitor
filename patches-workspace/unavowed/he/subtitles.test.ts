import assert from "node:assert/strict";
import test from "node:test";
import { clusters } from "./rtl.ts";
import { wrapSpeech } from "./subtitles.ts";

const width = (s: string) => clusters(s).length;
test("logical lines stay top to bottom before reversal, excluding cue width", () => {
  assert.equal(wrapSpeech("&1786 שָׁלוֹם לְךָ עוֹלָם", width, 7), "&1786 שָׁלוֹם לְךָ[עוֹלָם");
});
test("explicit pauses and trailing margins survive reflow", () => {
  assert.equal(wrapSpeech("&1 אָב גַּג[[אֵם יָד ", width, 4), "&1 אָב[גַּג[[אֵם[יָד ");
  assert.equal(wrapSpeech("אֵם יָד", width, 3), "אֵם יָד");
});
test("number groups and combining marks stay attached", () => {
  const text = "&2 הִנֵּה 12,000 שְׁקָלִים";
  assert.equal(
    wrapSpeech(text, (s) => s.replace(/\p{M}/gu, "").length, 7),
    "&2 הִנֵּה[12,000[שְׁקָלִים"
  );
});

import { descriptionWidth, layoutDescription } from "./descriptions.ts";
import { wrapLogical } from "./subtitles.ts";

test("multiword item action stays intact when description reflows", () => {
  const action = "<לִבְדִּיקָה מִקָּרוֹב>";
  const text = "תְּמוּנָה שֶׁל שְׁנֵי אֲנָשִׁים. " + action;
  const result = wrapLogical(text, width, 23);
  assert(result.includes("["));
  assert(result.includes(action));
  assert.equal(result.replaceAll("[", " "), text);
});

test("descriptions reserve space for the spirit's dynamic name", () => {
  const measure = (s: string) => width(s) * 10;
  assert.equal(descriptionWidth("רוּחַ %s", measure), 190);
  const text = "הָרוּחַ שֶׁל %s מַבִּיטָה בִּי בִּשְׁתִיקָה.";
  const lines = layoutDescription(text, measure).split("[");
  assert.equal(lines.join(" "), text);
  assert.equal(lines.length, 2);
  assert(lines.every((line) => descriptionWidth(line, measure) <= 340));
});

test("a prefix and modified initial vowel do not split a bank name", () => {
  const line = "&80 נֵלֵךְ לִגְרַנְט סִיטִי טְרַאסְט עַכְשָׁו";
  const result = wrapSpeech(line, width, 16, ["גרנט סיטי טראסט"]);
  assert.equal(result, "&80 נֵלֵךְ[לִגְרַנְט סִיטִי טְרַאסְט[עַכְשָׁו");
});
test("a name wider than the line can still wrap", () => {
  assert.equal(wrapSpeech("&1 סְטַן בֵּיְטְס", width, 5, ["סטן ביטס"]), "&1 סְטַן[בֵּיְטְס");
});

test("display warnings reserve ten decimal digits for a positive AGS integer", () => {
  assert.equal(
    descriptionWidth("x %d", (s) => s.length),
    12
  );
});
