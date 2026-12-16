import { expect, test } from "bun:test";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("OXENFREE cover follows installation while both banners stay available", () => {
  for (const installed of [false, true, false]) {
    const summary = gameSummary({
      id: 179,
      scummvm_id: "oxenfree",
      title: "OXENFREE",
      is_patched: installed,
      tags: [],
    } as unknown as Game);
    const locale = installed ? "he" : "en";
    expect(summary.coverLanguage).toBe(locale);
    expect(summary.covers?.[locale].src).toContain("/covers/oxenfree/" + locale + "/");
    expect(summary.banner?.he).toContain("/banners/oxenfree/he/");
    expect(summary.banner?.en).toContain("/banners/oxenfree/en/");
    expect(summary.description).toContain("אלכס");
  }
});
