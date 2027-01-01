import assert from "node:assert/strict";
import { test } from "node:test";
import { selective, unpointed } from "./niqqud.ts";

test("plain and selective Hebrew preserve spelling, punctuation and controls", () => {
  const text = "וְרוּפוּס, שָׁלוֹם! 42 — אֲבַקֵּשׁ<p200ms>";
  assert.equal(unpointed(text), "ורופוס, שלום! 42 — אבקש<p200ms>");
  const marked = selective(text, "Rufus");
  assert.equal(marked, "ורוּפוּס, שלום! 42 — אבקש<p200ms>");
  assert.equal(unpointed(marked), unpointed(text));
  assert.equal(selective(unpointed(text), "Rufus"), unpointed(text));
});

test("context distinguishes fishing and remote controls from unrelated senses", () => {
  const text = "דַּיִג, שַׁלָּט";
  assert.equal(selective(text, "The fisherman sees a sign"), "דיג, שלט");
  assert.equal(selective(text, "Fishing"), "דַּיג, שלט");
  assert.equal(selective(text, "remote"), "דיג, שַׁלָּט");
  assert.equal(selective("אוֹ", "Au contraire"), "או");
});
