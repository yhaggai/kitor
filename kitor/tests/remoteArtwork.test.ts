import { expect, test } from "bun:test";
import { catalogGameSummary, gameSummary, patchSummary } from "../src/lib/presentation";

const src = "https://assets.kitor.click/covers/remote-only-fixture/he/abc.png";
const banner = "https://assets.kitor.click/banners/remote-only-fixture/he/abc.png";
const screenshot = "https://assets.kitor.click/screenshots/remote-only-fixture/abc.jpg";
const game = {
  scummvm_id: "remote-only-fixture",
  title: "Remote fixture",
  title_he: null,
  steam_app_id: 1,
  artwork: {
    covers: { en: { src }, he: { src } },
    banner: { he: banner },
    screenshots: [{ src: screenshot }],
  },
};

test("library, patch and discovery summaries use artwork from the game response", () => {
  const summaries = [
    catalogGameSummary({ ...game, cover_url: null }),
    gameSummary({ ...game, id: 1, install_path: "/game", added_date: "2026-01-01" }),
    patchSummary({
      ...game,
      game_title: game.title,
      language: "he",
      source_type: "github",
      version: "1",
      download_url: "",
      description: "",
      author: "",
      game_installed: false,
      patch_installed: false,
    }),
  ];
  for (const summary of summaries) {
    expect(summary.covers?.he.src).toBe(src);
    expect(summary.banner?.he).toBe(banner);
    expect(summary.screenshots?.[0].src).toBe(screenshot);
  }
});

test("missing artwork categories fall back to the bundled mappings", () => {
  const bundled = { ...game, scummvm_id: "unavowed", cover_url: null, artwork: undefined };
  const original = catalogGameSummary(bundled);
  const partial = catalogGameSummary({ ...bundled, artwork: { banner: { he: banner } } });
  expect(partial.banner?.he).toBe(banner);
  expect(partial.covers).toEqual(original.covers);
  expect(partial.screenshots).toEqual(original.screenshots);
});
