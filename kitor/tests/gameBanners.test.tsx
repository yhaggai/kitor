import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import manifest from "../../assets/game-banners/layers.json";
import { GameBanner } from "../../packages/ui/src/components/GameBanner";
import { readLanguage, setAppLanguage } from "../../packages/ui/src/i18n";
import registry from "../patches/registry.json";
import banners from "../src/data/game-banners.json";
import { catalogGameSummary } from "../src/lib/presentation";

test("every patch entry has its own Hebrew banner", () => {
  const urls = new Set<string>();
  for (const game of registry.games.filter((entry) => entry.patches.length)) {
    const banner = banners[game.scummvm_id as keyof typeof banners];
    expect(banner).toBeDefined();
    const prefix = `/banners/${game.scummvm_id}/`;
    const hebrewArt = "logoHe" in banner ? banner.logoHe : banner.he;
    if (hebrewArt.startsWith(prefix)) {
      expect(game.patches.every((patch) => patch.publish === false)).toBe(true);
      expect(hebrewArt).toBe(prefix + "he.png");
      expect(banner.he).toBe(prefix + "he.webp");
      expect(banner.en).toBe(prefix + "en.webp");
      expect(banner.aspectRatio).toBeGreaterThan(1);
      urls.add(hebrewArt);
      continue;
    }
    expect(hebrewArt).toStartWith(`https://assets.kitor.click${prefix}he/`);
    if ("logoHe" in banner) {
      expect(banner.he).toStartWith(`https://assets.kitor.click${prefix}`);
      expect(banner.logoHe).not.toBe(banner.he);
    }
    if ("en" in banner) {
      expect(banner.en).toStartWith(`https://assets.kitor.click${prefix}en/`);
    }
    expect(banner.aspectRatio).toBeGreaterThan(1);
    urls.add(hebrewArt);
  }
  expect(urls.size).toBe(registry.games.filter((game) => game.patches.length).length);
});

test("catalog artwork uses Cloudflare and only clean landscapes receive a moving title", () => {
  const original = readLanguage();
  try {
    for (const [id, banner] of Object.entries(banners)) {
      if ("logoHe" in banner) continue;
      const record = manifest.games.find((entry) => entry.id === id);
      if (!record) throw new Error(`Missing banner sources for ${id}`);
      const game = catalogGameSummary({
        scummvm_id: id,
        title: record.edition,
        title_he: record.hebrew ?? null,
        steam_app_id: 0,
        cover_url: null,
      });
      const layers = game.banner?.layers;
      for (const { role, url, sha256 } of record.source) {
        expect(url).toStartWith("https://assets.kitor.click/");
        expect(url).toContain(sha256.slice(0, 12));
        if (role === "background") expect(layers?.background).toBe(url);
        if (role === "en") expect(layers?.logo).toBe(url);
        if (role === "he") expect(layers?.logoHe).toBe(url);
        if (role === "flat") expect(banner.he).toBe(url);
      }
      if (!layers) {
        expect(record.source.map((entry) => entry.role)).toEqual(["flat"]);
        expect(renderToStaticMarkup(<GameBanner game={game} />)).not.toContain("data-layered");
        continue;
      }
      expect(layers.logoHe).toStartWith(`https://assets.kitor.click/banners/${id}/he/`);
      expect(layers.logoHe).not.toBe(banner.he);
      expect(layers.logoHe).toBe(record.source.find(({ role }) => role === "he")?.url);
      const { left, top, width, height } = layers.placement;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(left + width).toBeLessThanOrEqual(100);
      expect(top + height).toBeLessThan(99);
      for (const language of ["he", "en"] as const) {
        setAppLanguage(language);
        const html = renderToStaticMarkup(<GameBanner game={game} />);
        const logo = language === "en" ? layers.logo : layers.logoHe;
        if (logo) {
          expect(html).toContain('data-layered="true"');
          expect(html).toContain(layers.background);
          expect(html).toContain(logo);
        } else {
          expect(html).toContain(banner.he);
          expect(html).not.toContain("data-layered");
        }
      }
    }
  } finally {
    setAppLanguage(original);
  }
});

test("a signed replacement does not inherit the old banner's title crop", () => {
  const game = {
    scummvm_id: "undertale",
    title: "UNDERTALE",
    title_he: "אנדרטייל",
    steam_app_id: 391540,
    cover_url: null,
  };
  const match = catalogGameSummary({ ...game, artwork: { banner: banners.undertale } });
  expect(match.banner?.layers).toBeDefined();
  const replacement = { he: "https://assets.kitor.click/banners/undertale/he/new.png" };
  const updated = catalogGameSummary({ ...game, artwork: { banner: replacement } });
  expect(updated.banner).toEqual(replacement);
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
  expect(html).not.toContain("data-banner-logo");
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
