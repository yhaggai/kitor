import { expect, test } from "bun:test";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("Little Misfortune defaults to Hebrew before and after installation while both banners stay available", () => {
  for (const installed of [false, true, false]) {
    const summary = gameSummary({
      id: 178,
      scummvm_id: "little-misfortune",
      title: "Little Misfortune",
      is_patched: installed,
      tags: [],
    } as unknown as Game);
    expect(summary.coverLanguage).toBe("he");
    expect(summary.covers?.he.src).toContain("/covers/little-misfortune/he/");
    expect(summary.covers?.en.src).toContain("/covers/little-misfortune/en/");
    expect(summary.banner?.he).toContain("/banners/little-misfortune/he/");
    expect(summary.banner?.en).toContain("/banners/little-misfortune/en/");
    expect(summary.description).toContain("מיספורצ׳ן");
  }
});
