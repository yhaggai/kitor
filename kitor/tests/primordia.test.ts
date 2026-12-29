import { expect, test } from "bun:test";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("Primordia shows both sets of hosted art across install and removal", () => {
  for (const installed of [false, true, false]) {
    const summary = gameSummary({
      id: 227000,
      scummvm_id: "primordia",
      title: "Primordia",
      is_patched: installed,
      translation_beta: true,
    } as Game);
    const language = installed ? "he" : "en";
    expect(summary.translationBeta).toBe(true);
    expect(summary.screenshots).toHaveLength(4);
    for (const image of summary.screenshots ?? []) {
      expect(image.src).toContain("https://assets.kitor.click/screenshots/primordia/");
      expect(image.altHe).toMatch(/[א-ת]/);
      expect(image.sourceUrl).toContain("/primordia/he/GALLERY.md");
    }
    expect(summary.coverLanguage).toBe(language);
    expect(summary.covers?.[language].src).toContain("/primordia/" + language + "/");
    expect(summary.banner?.[language]).toContain("/primordia/" + language + "/");
    expect(summary.banner?.layers?.logoHe).toContain("/primordia/he/");
    expect(summary.banner?.layers?.logo).toContain("/primordia/en/");
    expect(summary.description).toContain("קריספין");
  }
});
