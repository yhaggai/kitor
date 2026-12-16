import assert from "node:assert/strict";
import test from "node:test";
import { documentLayout, documentText, patchPanels } from "./documents.ts";
import { clusters } from "./rtl.ts";

test("journal append boundaries preserve logical order across gender branches", () => {
  for (const id of [631320, 631530, 632295, 632738, 643364, 643468, 666592]) {
    assert.equal(documentText(id, "שָׁלוֹם "), "שָׁלוֹם[");
    assert.throws(() => documentText(id, "שָׁלוֹם"));
  }
  assert.equal(documentText(631153, " בְּסֵדֶר."), "[בְּסֵדֶר.");
  assert.throws(() => documentText(631153, "בְּסֵדֶר."));
});
test("only selected dense paragraphs lose one blank line", () => {
  assert.equal(documentText(640902, "א[[ב[[ג"), "א[ב[[ג");
  assert.equal(documentText(641373, "א[[ב[[ג"), "א[[ב[[ג");
});
test("narrow documents wrap inside existing paragraph boundaries", () => {
  assert.equal(
    documentLayout(654987, "שָׁלוֹם עוֹלָם[[שָׁלוֹם", (s) => clusters(s).length, 24),
    "שָׁלוֹם[עוֹלָם[[שָׁלוֹם"
  );
});
test("dense email keeps its signature and paragraph spacing", () => {
  assert.equal(documentText(4688229, "א[[ב[[-ג"), "א[[ב[-ג");
  assert.equal(documentText(4687337, "א[[ב[[-ג"), "א[[ב[[-ג");
});
test("journal and bank letter preserve short phrases across wraps", () => {
  for (const [id, phrase] of [
    [642681, "לֹא הֶחֱזִיקָה"],
    [657570, "אֶת זֶה"],
  ] as const) {
    const measure = (s: string) => clusters(s).length;
    const line = "הִיא " + phrase + " פֹּה";
    const wrapped = documentLayout(id, line, measure, 18 + Math.max(7, measure(phrase)));
    assert(wrapped.includes("[") && wrapped.includes(phrase), wrapped);
    assert.equal(wrapped.replaceAll("[", " "), line);
  }
});

test("document labels share two explicit line intervals and retain adjacent font fields", () => {
  const data = Buffer.alloc(6000);
  data.writeInt32LE(19, 1810);
  for (const [slot, size] of [
    [14, 14],
    [15, 12],
  ]) {
    data.writeInt32LE(size, 4060 + 20 * slot);
    data.writeInt32LE(-1, 4064 + 20 * slot);
  }
  const controls = (
    [
      ["journal_text", 564, 279, 5],
      ["lbl_notepad", 543, 274, 15],
      ["lbl_bankEmail", 492, 319, 4],
      ["lbl_travis_email", 559, 187, 5],
      ["lbl_smithtext", 462, 310, 17],
    ] as const
  ).map(([name, width, height, slot], i) => {
    const at = 5000 + i * 20;
    data.writeInt32LE(slot, at);
    data.writeInt32LE(1, at + 8);
    return { name, width, height, id: "gui." + at, english: "" };
  });
  const writes = patchPanels(data, 0, controls);
  assert.equal(writes.size, 7);
  for (const [slot, interval] of [
    [14, 18],
    [15, 15],
  ]) {
    const at = 4072 + slot * 20;
    assert.equal(writes.get(at), 4);
    assert.equal(data.readInt32LE(at), interval);
    assert.equal(data.readInt32LE(at - 8), -1);
    assert.equal(data.readInt32LE(at - 4), 0);
  }
});
