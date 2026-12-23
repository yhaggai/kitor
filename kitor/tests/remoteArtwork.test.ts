import { expect, test } from "bun:test";
import { catalogGameSummary } from "../src/lib/presentation";
import { refreshRegistryArtwork } from "../src/lib/registryArtwork";

test("a remote-only game gets its artwork and survives an offline refresh", async () => {
  const id = "remote-only-fixture";
  const src = "https://assets.kitor.click/covers/remote-only-fixture/he/abc.png";
  const banner = "https://assets.kitor.click/banners/remote-only-fixture/he/abc.png";
  const screenshot = "https://assets.kitor.click/screenshots/remote-only-fixture/abc.jpg";
  const game = {
    scummvm_id: id,
    title: "Remote fixture",
    title_he: null,
    cover_url: null,
    steam_app_id: 1,
  };
  try {
    await refreshRegistryArtwork(async () => ({
      [id]: {
        covers: { en: { src }, he: { src } },
        banner: { he: banner },
        screenshots: [{ src: screenshot }],
      },
    }));
    expect(catalogGameSummary(game).covers?.he.src).toBe(src);
    expect(catalogGameSummary(game).banner?.he).toBe(banner);
    expect(catalogGameSummary(game).screenshots?.[0].src).toBe(screenshot);
    await refreshRegistryArtwork(async () => {
      throw new Error("offline");
    });
    expect(catalogGameSummary(game).banner?.he).toBe(banner);
  } finally {
    await refreshRegistryArtwork(async () => ({}));
  }
  expect(catalogGameSummary(game).banner).toBeUndefined();
});
