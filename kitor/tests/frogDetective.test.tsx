import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GameGallery } from "../../packages/ui/src/components/GameGallery";
import { readLanguage, setAppLanguage } from "../../packages/ui/src/i18n";
import registry from "../patches/registry.json";
import captures from "../src/data/game-captures.json";
import { catalogGameSummary, gameSummary, patchSummary } from "../src/lib/presentation";

test("Frog Detective beta shows the verified gallery and artwork across Kitor", () => {
  const entry = registry.games.find((game) => game.scummvm_id === "frog-detective-1")!;
  const images = captures["frog-detective-1"];
  expect(images).toHaveLength(3);
  const game = {
    ...entry,
    cover_url: null,
    title_he: entry.title_he ?? null,
    steam_app_id: 963000,
  };
  const items = [
    catalogGameSummary(game),
    gameSummary({ ...game, id: 1 } as Parameters<typeof gameSummary>[0]),
    patchSummary({
      scummvm_id: entry.scummvm_id,
      game_title: entry.title,
      language: "he",
      version: "0.1.6",
    } as Parameters<typeof patchSummary>[0]),
  ];
  expect(items[0].translationBeta).toBe(true);
  const initial = readLanguage();
  try {
    for (const item of items) {
      expect(item.screenshots).toEqual(images);
      expect(item.covers?.en.src).toStartWith(
        "https://assets.kitor.click/covers/frog-detective-1/en/"
      );
      expect(item.covers?.he.src).toStartWith(
        "https://assets.kitor.click/covers/frog-detective-1/he/"
      );
      expect(item.banner?.layers?.logoHe).toStartWith(
        "https://assets.kitor.click/banners/frog-detective-1/he/"
      );
      for (const language of ["he", "en"] as const) {
        setAppLanguage(language);
        const html = renderToStaticMarkup(<GameGallery {...item} />);
        expect(html).toContain(language === "he" ? images[0].altHe : images[0].alt);
      }
    }
  } finally {
    setAppLanguage(initial);
  }
});
