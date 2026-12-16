import { expect, test } from "bun:test";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("Little Misfortune cover follows installation while both banners stay available", () => {
  for (const installed of [false, true, false]) {
    const summary = gameSummary({
      id: 178,
      scummvm_id: "little-misfortune",
      title: "Little Misfortune",
      is_patched: installed,
      tags: [],
    } as unknown as Game);
    const locale = installed ? "he" : "en";
    expect(summary.coverLanguage).toBe(locale);
    expect(summary.covers?.[locale].src).toContain("/covers/little-misfortune/" + locale + "/");
    expect(summary.banner?.he).toContain("/banners/little-misfortune/he/");
    expect(summary.banner?.en).toContain("/banners/little-misfortune/en/");
    expect(summary.description).toContain("מיספורצ׳ן");
  }
});
