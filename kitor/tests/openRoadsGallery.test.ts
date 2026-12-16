import { expect, test } from "bun:test";
import captures from "../src/data/game-captures.json";
import { catalogGameSummary, gameSummary, patchSummary } from "../src/lib/presentation";

const images = captures["open-roads"];

test("Open Roads preview captures are distinct and traceable", () => {
  expect(images.length).toBeGreaterThanOrEqual(4);
  expect(new Set(images.map((image) => image.src)).size).toBe(images.length);
  for (const image of images) {
    expect(image.src).toMatch(
      /^https:\/\/assets\.kitor\.click\/screenshots\/open-roads\/[a-f0-9]{16}\.jpg$/
    );
    expect(image.sourceUrl).toBe("https://github.com/yhaggai/kitor/pull/167");
    expect(image.alt).toContain("Hebrew");
  }
});

test("Open Roads shows the same preview in beta discovery, library and patch views", () => {
  const entry = {
    scummvm_id: "open-roads",
    title: "Open Roads",
    title_he: null,
    cover_url: null,
    steam_app_id: 1497360,
    translation_beta: true,
  };
  const catalog = catalogGameSummary(entry);
  expect(catalog.translationBeta).toBe(true);
  expect(catalog.screenshots).toEqual(images);
  expect(gameSummary({ ...entry, id: 1 } as Parameters<typeof gameSummary>[0]).screenshots).toEqual(
    images
  );
  expect(
    patchSummary({
      scummvm_id: entry.scummvm_id,
      game_title: entry.title,
      language: "he",
      version: "1",
    } as Parameters<typeof patchSummary>[0]).screenshots
  ).toEqual(images);
});
