import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GameGallery } from "../../packages/ui/src/components/GameGallery";
import galleries from "../src/data/game-galleries.json";
import { gameSummary, patchSummary } from "../src/lib/presentation";

test("all gallery images use Cloudflare and retain their source attribution", () => {
  for (const [id, images] of Object.entries(galleries)) {
    expect(images.length).toBeGreaterThan(0);
    expect(new Set(images.map((image) => image.src)).size).toBe(images.length);
    for (const image of images) {
      if (id === "the-first-tree") {
        expect(image.src).toMatch(
          /^https:\/\/assets\.kitor\.click\/screenshots\/the-first-tree\/[a-f0-9]{12}\.png$/
        );
        expect(image.sourceUrl).toBe("https://store.steampowered.com/app/555150/");
        continue;
      }
      expect(image.src).toMatch(
        /^https:\/\/assets\.kitor\.click\/screenshots\/[^/]+\/[a-f0-9]{16}\.jpg$/
      );
      if (id === "mutazione") {
        expect(image.sourceUrl).toBe("https://store.steampowered.com/app/1080750/");
      } else if (id === "runaway") {
        expect(image.sourceUrl).toBe("https://github.com/yhaggai/kitor/pull/203");
        expect(image.src).toContain("/screenshots/runaway/");
        expect(image).toHaveProperty("altHe");
      } else if (id === "truberbrook") {
        expect(image.sourceUrl).toBe(
          "https://github.com/yhaggai/kitor/tree/v1/patches-workspace/truberbrook/he#scene-verification"
        );
        expect(image.src).toContain("/screenshots/truberbrook/");
        expect(image).toHaveProperty("altHe");
      } else if (id === "full-throttle-remastered") {
        expect(image.sourceUrl).toBe("https://github.com/yhaggai/kitor/pull/175");
        expect(image).toHaveProperty("altHe");
      } else {
        expect(new URL(image.sourceUrl).hostname).toBe("www.facebook.com");
      }
    }
  }
});

test("games without screenshots do not show an empty gallery", () => {
  expect(renderToStaticMarkup(<GameGallery title="Unknown" />)).toBe("");
});

test("both installed games and discovery patches receive their gallery", () => {
  // These adapters only read the listed fields for a minimal uninstalled game/patch.
  const game = gameSummary({ id: 1, scummvm_id: "sq1sci", title: "Space Quest" } as Parameters<
    typeof gameSummary
  >[0]);
  const patch = patchSummary({
    scummvm_id: "sq1sci",
    game_title: "Space Quest",
    language: "he",
    version: "1",
  } as Parameters<typeof patchSummary>[0]);
  expect(game.screenshots).toEqual(galleries.sq1sci);
  expect(patch.screenshots).toEqual(galleries.sq1sci);
});

test("Runaway keeps its Hebrew gallery through installation and removal", () => {
  const item = { id: 7210, scummvm_id: "runaway", title: "Runaway" };
  for (const is_patched of [false, true, false]) {
    const game = gameSummary({ ...item, is_patched } as Parameters<typeof gameSummary>[0]);
    expect(game.coverLanguage).toBe(is_patched ? "he" : "en");
    expect(game.screenshots).toEqual(galleries.runaway);
    expect(game.screenshots?.length).toBeGreaterThanOrEqual(6);
    expect(game.banner?.he).toContain("/banners/runaway/he/");
  }
});
