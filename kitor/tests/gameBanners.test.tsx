import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GameBanner } from "../../packages/ui/src/components/GameBanner";
import registry from "../patches/registry.json";
import banners from "../src/data/game-banners.json";

test("every patch entry has its own published Hebrew banner", () => {
  const urls = new Set<string>();
  for (const game of registry.games.filter((entry) => entry.patches.length)) {
    const banner = banners[game.scummvm_id as keyof typeof banners];
    expect(banner).toBeDefined();
    expect(banner.he).toStartWith(`https://assets.kitor.click/banners/${game.scummvm_id}/he/`);
    if ("en" in banner) {
      expect(banner.en).toStartWith(`https://assets.kitor.click/banners/${game.scummvm_id}/en/`);
      expect(banner.aspectRatio).toBeGreaterThan(1);
    } else {
      expect(banner.aspectRatio).toBe(3);
    }
    urls.add(banner.he);
  }
  expect(urls.size).toBe(registry.games.filter((game) => game.patches.length).length);
});

test("Hebrew-only banners render without an English selector or logo", () => {
  const html = renderToStaticMarkup(
    <GameBanner
      game={{ id: "undertale", title: "Undertale", status: "available", banner: banners.undertale }}
    />
  );
  expect(html).toContain(banners.undertale.he);
  expect(html).toMatch(/Hebrew banner|באנר ב.עברית/);
  expect(html).not.toContain("English");
  expect(html).not.toContain("fieldset");
  expect(html).not.toContain("kt-game-banner-logo");
});

test("bilingual banners show the Hebrew artwork without language controls", () => {
  const html = renderToStaticMarkup(
    <GameBanner
      game={{
        id: "truberbrook",
        title: "Trüberbrook",
        status: "available",
        banner: banners["truberbrook"],
      }}
    />
  );
  expect(html).toContain(banners["truberbrook"].he);
  expect(html).not.toContain(banners["truberbrook"].en);
  expect(html).not.toContain("fieldset");
  expect(html).not.toContain("button");
});
