import { expect, test } from "bun:test";
import { discoveryPatches, patchSummary } from "../src/lib/presentation";
import type { PatchWithStatus } from "../src/store/store";

const original = {
  scummvm_id: "moomin-midsummer-madness",
  game_title: "Moomin: Midsummer Madness",
  language: "he",
  version: "0.1.6-download1",
  game_installed: true,
  patch_installed: false,
} as PatchWithStatus;
const dubbed = { ...original, language: "he-x-dub", version: "0.2.0" };
const other = { ...original, scummvm_id: "undertale", game_title: "Undertale" };

test("discovery shows one card per game in catalog order", () => {
  expect(discoveryPatches([original, other, dubbed])).toEqual([original, other]);
});

test("the installed voice option determines the card status and navigation identity", () => {
  const active = { ...dubbed, patch_installed: true };
  const cards = discoveryPatches([original, other, active]).map(patchSummary);
  expect(cards.map((card) => card.id)).toEqual([patchSummary(active).id, patchSummary(other).id]);
  expect(cards[0].status).toBe("ready");
});
