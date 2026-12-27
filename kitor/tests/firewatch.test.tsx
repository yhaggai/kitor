import { expect, test } from "bun:test";
import { Tag } from "@kitor/registry";
import { ArtworkSchema, validateRegistry } from "@kitor/registry/schema";
import { renderToStaticMarkup } from "react-dom/server";
import { categoryLabel, hasCategory } from "../../packages/ui/src/categories";
import { GameBanner } from "../../packages/ui/src/components/GameBanner";
import { readLanguage, setAppLanguage } from "../../packages/ui/src/i18n";
import { CategoryRow } from "../../packages/ui/src/views/CategoryRow";
import registry from "../patches/registry.json";
import banners from "../src/data/game-banners.json";
import covers from "../src/data/game-box-covers.json";

test("Firewatch appears in the Hot Kitor row of the discover catalog", () => {
  const games = validateRegistry(registry)
    .games.filter((game) => game.patches.length && hasCategory(game.tags, Tag.HotKitor))
    .map((game) => ({
      id: game.scummvm_id,
      title: game.title,
      addedOn: game.added_on ?? undefined,
      status: "available" as const,
    }));
  const html = renderToStaticMarkup(
    <CategoryRow
      title={categoryLabel(Tag.HotKitor)}
      category={Tag.HotKitor}
      games={games}
      sortOrder="default"
      onSortChange={() => {}}
      onOpen={() => {}}
    />
  );
  expect(html).toContain("Firewatch");
});

test("Firewatch signed artwork preserves the independent Hebrew logo", () => {
  const { banner } = ArtworkSchema.parse({ banner: banners.firewatch, covers: covers.firewatch });
  expect(banner?.logoHe).toEqual(banners.firewatch.logoHe);
  const previous = readLanguage();
  try {
    for (const language of ["he", "en"] as const) {
      setAppLanguage(language);
      const html = renderToStaticMarkup(
        <GameBanner game={{ id: "firewatch", title: "Firewatch", status: "available", banner }} />
      );
      const logo = language === "he" ? banners.firewatch.logoHe : banners.firewatch.logo;
      expect(html).toContain('data-layered="true"');
      expect(html).toContain("data-banner-logo");
      expect(html).toContain(banners.firewatch[language]);
      expect(html).toContain(logo);
      for (const url of [logo, banners.firewatch[language], covers.firewatch[language].src]) {
        expect(url).toStartWith("https://assets.kitor.click/");
      }
    }
  } finally {
    setAppLanguage(previous);
  }
});
