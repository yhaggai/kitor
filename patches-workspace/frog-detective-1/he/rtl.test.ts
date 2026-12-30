import assert from "node:assert/strict";
import { test } from "node:test";
import { layout, origin, rtlCodes } from "./rtl.ts";

const identity = (s: string) => s;
test("mixed script UI retains Latin and numeric order", () => {
  assert.equal(layout("_menu/test", "שלום ABC 12", identity), "ABC 12 םולש");
});
test("choice tags and tracking marker survive visual ordering", () => {
  assert.equal(
    layout("_yarn/test", "קח <highlight>דג</highlight> <dont_track>", identity),
    "<highlight>גד</highlight> חק <dont_track>"
  );
});
test("speaker is parsed before the RTL origin and marks stay attached", () => {
  for (const g of ["שָׁ", "ם", "!"]) rtlCodes.set(g, g);
  assert.equal(layout("_yarn/test", "d: שָׁם!", identity), "d: " + origin + "שָׁם!");
});
test("teaser keeps lines in reading order before visual reordering", () => {
  const words = ["תַּעֲלוּמַת", "הַמְּכַשֵּׁפָה", "הַבִּלְתִּי נִרְאֵית"];
  const render = (word: string) => layout("_menu/ep2_sub_title", word, identity);
  assert.equal(
    render(words.join(" ")),
    words.map((w) => layout("_menu/line", w, identity)).join("\n")
  );
});
