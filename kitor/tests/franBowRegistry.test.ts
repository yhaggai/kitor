import { expect, test } from "bun:test";
import { validateRegistry } from "@kitor/registry/schema";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import bannerManifest from "../../assets/game-banners/manifest.json";
import coverManifest from "../../assets/game-boxes/covers/manifest.json";
import { BannerArtwork } from "../../packages/ui/src/components/BannerArtwork";
import registry from "../patches/registry.json";
import banners from "../src/data/game-banners.json";
import covers from "../src/data/game-box-covers.json";

test("Fran Bow detection requires the Windows Unity edition", () => {
  const game = validateRegistry(registry).games.find((g) => g.scummvm_id === "fran-bow");
  expect(game).toMatchObject({
    steam_app_id: 362680,
    discover_without_patch: true,
    patches: [],
    behavior: {
      detection: {
        mode: "layouts",
        layouts: [
          {
            required_files: [
              "Fran Bow.exe",
              "Fran Bow_Data/app.info",
              "Fran Bow_Data/Managed/Assembly-CSharp.dll",
              "Fran Bow_Data/resources.assets",
            ],
            file_checks: [
              {
                kind: "text",
                path: "Fran Bow_Data/app.info",
                equals: "Killmonday Games AB\nFran Bow",
                normalization: "trim_crlf",
              },
            ],
          },
        ],
      },
    },
  });
});
test("Fran Bow uses the Cloudflare covers and independent parallax titles in both languages", () => {
  const artwork = coverManifest.games.find((entry) => entry.game_id === "fran-bow");
  const banner = banners["fran-bow"];
  const assets = bannerManifest.games.find((entry) => entry.game_id === "fran-bow");
  if (!artwork || !assets) throw new Error("Missing Fran Bow artwork manifest");
  for (const lang of ["en", "he"] as const) {
    const src = covers["fran-bow"][lang].src;
    expect(src).toBe(artwork.covers[lang].variant_urls["480"]);
    expect(src).toContain(`/covers/fran-bow/${lang}/`);
    const logo = lang === "en" ? banner.logo : banner.logoHe;
    expect(logo).toBe((lang === "en" ? assets.logo : assets.logoHe)?.url);
    expect(banner[lang]).toBe(lang === "en" ? assets.english?.url : assets.url);
    const html = renderToStaticMarkup(
      createElement(BannerArtwork, { banner, language: lang, title: "Fran Bow" })
    );
    expect(html).toContain('data-layered="true"');
    expect(html).toContain(banner[lang]);
    expect(html).toContain(logo);
  }
});
