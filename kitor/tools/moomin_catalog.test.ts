import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { updateCatalog } from "../../patches-workspace/moomin-midsummer-madness/he/native/catalog_crc";
import { ROOT } from "./build_download_packages";
import { csvRows } from "./check_translation_pr";

const base = join(ROOT, "patches-workspace/moomin-midsummer-madness/he");
const json = (name: string) => JSON.parse(readFileSync(join(base, name + ".json"), "utf8"));
const [header, ...data] = csvRows(readFileSync(join(base, "catalog.csv")), true);
const rows = new Map(
  data.map((values) => {
    const row = Object.fromEntries(header.map((name, i) => [name, values[i]]));
    return [row.stable_id, row];
  })
);
const marks = /[\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7]/gu;
const plain = (text: string) => text.replace(marks, "");
const boarding = JSON.stringify([
  "dialogue_chapter2_pier_cutscene_both_boarding_pier",
  "phrases",
  0,
  "phrase",
  "text",
]);

test("Moomin preserves reviewed corrections and grammatical agreement", () => {
  expect(rows.size).toBe(4692);
  expect(rows.size).toBe(data.length);
  const review = json("agreement-review");
  expect(review.corrections).toHaveLength(review.corrected_rows);
  for (const { stable_id, en, after_pointed, after_unpointed } of review.corrections) {
    const row = rows.get(stable_id);
    expect(row?.en).toBe(en);
    expect(row?.he_pointed).toBe(after_pointed);
    expect(row?.he_unpointed).toBe(after_unpointed);
    expect(plain(after_pointed)).toBe(after_unpointed);
  }
  expect(plain(rows.get(boarding)?.he_pointed ?? "")).toBe("ספינות כאלה אני אוהבת!");
  const group = JSON.stringify([
    "dialogue_chapter4_stage_repeatquest_mamma",
    "phrases",
    0,
    "phrase",
    "text",
  ]);
  expect(plain(rows.get(group)?.he_pointed ?? "")).toContain("מצאתם");
});
test("Moomin speaker identities match the persisted character cards", () => {
  const { characters, phrases } = json("speaker-context");
  const { speakers, collectives } = json("speaker-agreement");
  expect(Object.keys(speakers).sort()).toEqual(Object.keys(characters).sort());
  expect(speakers.character_bushkid.gender).toBe("masculine");
  expect(speakers.character_trainer.gender).toBe("feminine");
  expect(speakers.character_artist.basis).toBe("documented grammatical convention");
  expect(speakers.character_someone.gender).toBe("unspecified");
  for (const id of Object.keys(speakers)) expect(speakers[id].number).toBe("singular");
  expect(collectives.police_chief_disguise).toMatchObject({
    role_number: "singular",
    participant_number: "plural",
  });
  expect(Object.keys(phrases)).toHaveLength(3866);
  for (const id of Object.keys(phrases)) {
    const name = characters[phrases[id].character_card];
    expect(name).toBeDefined();
    expect(rows.get(id)?.speaker).toBe(name);
  }
  expect(phrases[boarding]).toMatchObject({
    character_card: "character_little_my",
    emotion: "happy",
  });
});
test("Moomin keeps reviewed readings including attached prefixes", () => {
  const glossary = json("niqqud-glossary");
  const terms = ["השמנטפים", "השמנטף", "שמנטפים", "שמנטף", "אומללית"];
  const alternatives = terms
    .map((term) => [...term].map((letter) => letter + marks.source + "*").join(""))
    .join("|");
  const pattern = new RegExp(
    `(?<![א-ת])((?:[ובכלמשה]${marks.source}*){0,3}?)(${alternatives})(?![א-ת])`,
    "gu"
  );
  let renamed = 0;
  for (const row of rows.values()) {
    const text = row.he_pointed;
    for (const [, , term] of text.matchAll(pattern))
      expect(term, row.stable_id).toBe(glossary[plain(term)]);
    const stripped = plain(text);
    expect(stripped).not.toMatch(/מיסאבל|אומללת/u);
    if (stripped.includes("אומללית")) renamed++;
  }
  expect(renamed).toBe(31);
});
test("Moomin composite glyph IDs are unique and published ink margins are safe", () => {
  const glyphs: Record<string, number> = json("niqqud-glyphs");
  const codes = Object.values(glyphs);
  expect(new Set(codes).size).toBe(codes.length);
  expect(new Set(Object.keys(glyphs).map((key) => key.normalize("NFD"))).size).toBe(codes.length);
  for (const code of codes)
    expect(Number.isInteger(code) && code >= 0xe200 && code < 0xf000).toBe(true);
  const bundles = json("font-spacing-report");
  expect(bundles.length).toBeGreaterThan(0);
  for (const bundle of bundles)
    for (const font of bundle.fonts) {
      expect(font.hebrew_glyphs_checked).toBeGreaterThan(0);
      expect(font.minimum_side_margin).toBeGreaterThanOrEqual(2);
    }
});

test("Moomin updates both CRCs without changing surrounding bytes and rejects ambiguous sources", () => {
  const crc = (value: number) => {
    const data = Buffer.alloc(4);
    data.writeUInt32LE(value);
    return data;
  };
  const catalog = (db: number, font: number) =>
    Buffer.concat([
      Buffer.from("prefix"),
      crc(db),
      Buffer.from("middle"),
      crc(font),
      Buffer.from("suffix"),
    ]);
  expect(
    updateCatalog(catalog(123, 456), [
      { original: crc(123), installed: crc(789) },
      { original: crc(456), installed: crc(1011) },
    ])
  ).toEqual(catalog(789, 1011));
  for (const [input, value] of [
    [catalog(1, 2), 123],
    [catalog(123, 123), 123],
    [catalog(0, 1), 0],
  ] as const) {
    expect(() => updateCatalog(input, [{ original: crc(value), installed: crc(789) }])).toThrow();
  }
});
