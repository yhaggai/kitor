import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import uploads from "../../assets/game-banners/deponia-upload-verification.json";
import { BannerArtwork } from "../../packages/ui/src/components/BannerArtwork";
import { GameCover } from "../../packages/ui/src/components/GameCover";
import registry from "../patches/registry.json";
import { catalogGameSummary } from "../src/lib/presentation";

test("Deponia uses Cloudflare bilingual covers and keeps both logos left of Rufus", () => {
  const entry = registry.games.find((game) => game.scummvm_id === "deponia")!;
  const game = catalogGameSummary(entry);
  const layers = game.banner!.layers!;
  const { left, width } = layers.placement;
  expect(left + width).toBeLessThan(39);
  const files = [
    layers.background,
    layers.logo,
    layers.logoHe!,
    game.banner!.en!,
    game.banner!.he!,
  ];
  for (const language of ["en", "he"] as const) {
    const cover = game.covers![language];
    files.push(cover.src);
    const box = renderToStaticMarkup(<GameCover game={game} language={language} />);
    expect(box).toContain(cover.src);
    const banner = renderToStaticMarkup(
      <BannerArtwork banner={game.banner} language={language} title={cover.title!} />
    );
    expect(banner).toContain(layers.background);
    expect(banner).toContain(language === "he" ? layers.logoHe! : layers.logo);
  }
  for (const file of files) {
    const url = new URL(file);
    expect(url.origin).toBe("https://assets.kitor.click");
    const upload = uploads.find((entry) => url.pathname.endsWith(new URL(entry.url).pathname));
    expect(upload).toBeDefined();
    expect(file).toContain(upload!.sha256.slice(0, 12));
  }
});
