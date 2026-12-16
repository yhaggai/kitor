import assert from "node:assert/strict";
import test from "node:test";
import { choiceLayout, optionWidth } from "./choices.ts";
import { clusters } from "./rtl.ts";

const measure = (s: string) => clusters(s).length * 10;
test("option widths reserve independent space for the old and new names", () => {
  assert.equal(optionWidth("<$NEWHERONAME> $HERONAME", measure), 390);
});
test("two-line label remains attached to the first sentence", () => {
  const a = "<$NEWHERONAME> קַל יוֹתֵר כְּשֶׁיּוֹדְעִים מִי הָאוֹיֵב, לֹא?";
  const b = "לָאוֹיֵב שֶׁלִּי נָתַתִּי שֵׁם. $HERONAME.";
  assert.equal(choiceLayout("dialog.142.22", a + " " + b, measure), a + "[" + b);
});
test("an oversized new choice requires review", () => {
  assert.throws(() => choiceLayout("dialog.999.1", "שָׁלוֹם ".repeat(16), measure));
});

test("a wide player name moves the second sentence to its own line", () => {
  const first = "לֹא אֲדַבֵּר בְּשֵׁם $HERONAME.";
  const second = "הַתְּמוּנָה הַזֹּאת מַזְכִּירָה לִי כַּמָּה הָיִיתִי מְאֻשֶּׁרֶת.";
  const width = (s: string) => clusters(s).length * 8;
  assert.equal(choiceLayout("dialog.189.16", first + " " + second, width), first + "[" + second);
});
