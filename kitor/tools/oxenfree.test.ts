import { expect, test } from "bun:test";
import { gameSummary } from "../src/lib/presentation";
import type { Game } from "../src/store/store";

test("OXENFREE defaults to Hebrew before and after installation while both banners stay available", () => {
  for (const installed of [false, true, false]) {
    const summary = gameSummary({
      id: 179,
      scummvm_id: "oxenfree",
      title: "OXENFREE",
      is_patched: installed,
      tags: [],
    } as unknown as Game);
    expect(summary.coverLanguage).toBe("he");
    expect(summary.covers?.he.src).toContain("/covers/oxenfree/he/");
    expect(summary.covers?.en.src).toContain("/covers/oxenfree/en/");
    expect(summary.banner?.he).toContain("/banners/oxenfree/he/");
    expect(summary.banner?.en).toContain("/banners/oxenfree/en/");
    expect(summary.description).toContain("אלכס");
  }
});
