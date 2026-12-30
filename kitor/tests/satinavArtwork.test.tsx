import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { GameBox, setAppLanguage } from "@kitor/ui";
import { renderToStaticMarkup } from "react-dom/server";
import { GameBanner } from "../../packages/ui/src/components/GameBanner";
import { readLanguage } from "../../packages/ui/src/i18n";
import registry from "../patches/registry.json";
import { catalogGameSummary } from "../src/lib/presentation";

test("Chains of Satinav loads both covers and the matching banner logo", () => {
  const entry = registry.games.find((game) => game.steam_app_id === 203830);
  if (!entry) throw new Error("Missing Satinav registry entry");
  const game = catalogGameSummary(entry);
  const original = readLanguage();
  try {
    for (const language of ["en", "he"] as const) {
      setAppLanguage(language);
      const html = renderToStaticMarkup(
        <>
          <GameBanner game={game} />
          <GameBox game={game} />
        </>
      );
      expect(html).toContain(`logo-${language}.webp`);
      expect(html).toContain("data-layered");
      for (const file of ["hero.jpg", `logo-${language}.webp`, `${language}.webp`]) {
        const path = `/covers/chains-of-satinav/${file}`;
        expect(html).toContain(path);
        expect(existsSync(new URL(`../public${path}`, import.meta.url))).toBe(true);
      }
    }
  } finally {
    setAppLanguage(original);
  }
});
