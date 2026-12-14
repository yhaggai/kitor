import { expect, test } from "bun:test";
import {
  carryNiqqud,
  reconcileTranslationVariants,
  unpointHebrew,
} from "../src/lib/translationVariants";

const rows = [
  { key: "regular", hebrew: "שלום עולם!" },
  { key: "pointed", hebrew: "שָׁלוֹם עוֹלָם!" },
];

test("regular wording changes preserve existing niqqud on unchanged words", () => {
  expect(carryNiqqud("<b>שלום חבר!</b>", "<b>שָׁלוֹם עוֹלָם!</b>")).toBe("<b>שָׁלוֹם חבר!</b>");
  expect(carryNiqqud("שלום לכל עולם!", rows[1].hebrew)).toBe("שָׁלוֹם לכל עוֹלָם!");
});

test("pointed wording changes strip only Hebrew marks for the regular variant", () => {
  expect(unpointHebrew("<b>שָׁלוֹם!</b> Café")).toBe("<b>שלום!</b> Café");
  expect(carryNiqqud("שלום עוֹלַם!", rows[1].hebrew)).toBe("שָׁלוֹם עוֹלַם!");
});

test("older one-sided drafts synchronize in either direction", () => {
  expect(reconcileTranslationVariants(rows, { regular: "שלום חבר!" })).toEqual({
    regular: "שלום חבר!",
    pointed: "שָׁלוֹם חבר!",
  });
  expect(reconcileTranslationVariants(rows, { pointed: "שָׁלוֹם חָבֵר!" })).toEqual({
    regular: "שלום חבר!",
    pointed: "שָׁלוֹם חָבֵר!",
  });
});

test("niqqud-only changes and explicit conflicting edits survive loading", () => {
  const niqqudOnly = { pointed: "שָׁלוֹם עוֹלַם!" };
  expect(reconcileTranslationVariants(rows, niqqudOnly)).toBe(niqqudOnly);
  const conflicting = { regular: "שלום חבר!", pointed: "שָׁלוֹם שָׁכֵן!" };
  expect(reconcileTranslationVariants(rows, conflicting)).toBe(conflicting);
});
