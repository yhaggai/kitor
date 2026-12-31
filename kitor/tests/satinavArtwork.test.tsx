import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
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
      expect(html).toContain("data-layered");
      const paths = [
        game.covers?.[language].src,
        game.banner?.layers?.background,
        language === "he" ? game.banner?.layers?.logoHe : game.banner?.layers?.logo,
      ];
      for (const [index, name] of [
        `${language}.webp`,
        "hero.jpg",
        `logo-${language}.webp`,
      ].entries()) {
        const file = new URL(`../public/covers/chains-of-satinav/${name}`, import.meta.url);
        const digest = createHash("sha256").update(readFileSync(file)).digest("hex");
        expect(paths[index]).toContain(digest.slice(0, 12));
        expect(html).toContain(paths[index]);
      }
    }
  } finally {
    setAppLanguage(original);
  }
});
