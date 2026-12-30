import { expect, test } from "bun:test";
import { validateDescriptions } from "./descriptions";

test("reports every missing or blank description by game and language", () => {
  const games = ["missing", "blank", "partial"].map((scummvm_id) => ({ scummvm_id }));
  expect(() =>
    validateDescriptions(games, {
      blank: { description: "  ", descriptionEn: "Story" },
      partial: { description: "סיפור", descriptionEn: null },
    })
  ).toThrow("missing: Hebrew\nmissing: English\nblank: Hebrew\npartial: English");
});

test("accepts a game with both descriptions", () => {
  expect(() =>
    validateDescriptions([{ scummvm_id: "game" }], {
      game: { description: "סיפור", descriptionEn: "Story" },
    })
  ).not.toThrow();
});
