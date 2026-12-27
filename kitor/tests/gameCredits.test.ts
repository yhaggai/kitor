import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import credits from "../src/data/game-credits.json";
import { gameCredits } from "../src/lib/gameCredits";

test("developer and publisher shelves preserve credits and resolve local artwork", () => {
  for (const [id, game] of Object.entries(credits.games)) {
    const { originalDevelopers = [], publishers = [] } = gameCredits(id);
    expect(originalDevelopers.map((studio) => studio.id)).toEqual(game.originalDevelopers);
    expect(publishers.map((studio) => studio.name)).toEqual(game.publishers);
    for (const studio of [...originalDevelopers, ...publishers]) {
      expect(Object.hasOwn(credits.studios, studio.id)).toBe(true);
      if (studio.logo) {
        expect(existsSync(new URL(`../public${studio.logo}`, import.meta.url))).toBe(true);
      }
    }
  }
});
