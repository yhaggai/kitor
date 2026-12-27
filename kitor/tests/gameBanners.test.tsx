import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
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
    if (banner.he.startsWith("/")) {
      expect(banner.he === "/open-roads-banner.webp" || banner.he.startsWith(prefix)).toBe(true);
    } else {
      expect(banner.he).toStartWith(`https://assets.kitor.click${prefix}he/`);
    }
    if ("en" in banner) {
      if (banner.en.startsWith("/")) expect(banner.en).toStartWith(prefix);
      else expect(banner.en).toStartWith(`https://assets.kitor.click${prefix}en/`);
    }
    expect(banner.aspectRatio).toBeGreaterThan(1);
    urls.add(banner.he);
  }
  expect(urls.size).toBe(registry.games.filter((game) => game.patches.length).length);
});

test("every catalog banner has a background and both title layers", async () => {
  const original = readLanguage();
  try {
    for (const [id, banner] of Object.entries(banners)) {
      // Games supplied with separate logos already use the shared renderer.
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
      if (!layers) throw new Error(`Missing banner layers for ${id}`);
      expect(record.source.map((source) => source.role)).toEqual(["background", "he", "en"]);
      for (const { role, url, sha256 } of record.source) {
        const expected =
          role === "background" ? layers.background : layers[role as "he" | "en"].src;
        expect(url).toBe(expected);
        if (url.startsWith("/")) {
          const bytes = await Bun.file(new URL(`../public${url}`, import.meta.url)).arrayBuffer();
          expect(createHash("sha256").update(new Uint8Array(bytes)).digest("hex")).toBe(sha256);
        } else {
          expect(url).toStartWith("https://assets.kitor.click/");
          expect(url).toContain(sha256.slice(0, 12));
        }
      }
      for (const language of ["he", "en"] as const) {
        setAppLanguage(language);
        const { placement, crop, src } = layers[language];
        for (const box of [placement, crop]) {
          if (!box) continue;
          expect(box.top).toBeGreaterThanOrEqual(0);
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.width).toBeGreaterThan(0);
          expect(box.height).toBeGreaterThan(0);
          expect(box.left + box.width).toBeLessThanOrEqual(100.01);
          expect(box.top + box.height).toBeLessThanOrEqual(100.01);
        }
        const html = renderToStaticMarkup(<GameBanner game={game} />);
        expect(html).toContain('data-layered="true"');
        expect(html).toContain(layers.background);
        expect(html).toContain(`class="kt-game-banner-logo" src="${src}"`);
        expect(html).not.toContain("button");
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
