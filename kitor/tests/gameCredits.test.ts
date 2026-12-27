import { expect, test } from "bun:test";
import credits from "../src/data/game-credits.json";
import { gameCredits } from "../src/lib/gameCredits";

test("developer and publisher shelves preserve credits and resolve Cloudflare artwork", () => {
  for (const [id, game] of Object.entries(credits.games)) {
    const { originalDevelopers = [], publishers = [] } = gameCredits(id);
    expect(originalDevelopers.map((studio) => studio.id)).toEqual(game.originalDevelopers);
    expect(publishers.map((studio) => studio.name)).toEqual(game.publishers);
    for (const studio of [...originalDevelopers, ...publishers]) {
      expect(Object.hasOwn(credits.studios, studio.id)).toBe(true);
      if (studio.logo) {
        const url = new URL(studio.logo);
        expect(url.origin).toBe("https://assets.kitor.click");
        expect(url.pathname.startsWith(`/studio-logos/${studio.id}/`)).toBe(true);
        expect(url.pathname.split("/").pop()).toMatch(/^[a-f0-9]{12}\.(svg|png|jpg|webp)$/);
      }
    }
  }
});
