import { expect, test } from "bun:test";
import art from "../../patches-workspace/truberbrook/he/artwork.json";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("Trüberbrook uses the hosted artwork through installation and rollback", () => {
  for (const patched of [false, true, false]) {
    const game: Game = {
      id: 757300,
      scummvm_id: "truberbrook",
      title: "Trüberbrook",
      install_path: "/test",
      added_date: "2026-12-16",
      has_available_patch: true,
      is_patched: patched,
      translation_beta: true,
    };
    const summary = gameSummary(game);
    const language = patched ? "he" : "en";
    expect(summary.translationBeta).toBe(true);
    expect(summary.description).toContain("טרוברברוק");
    expect(summary.coverLanguage).toBe(language);
    expect(summary.covers?.[language].src).toEndWith(art.cover[language].key);
    expect(summary.banner?.[language]).toBe(art.banner[language].url);
  }
});
