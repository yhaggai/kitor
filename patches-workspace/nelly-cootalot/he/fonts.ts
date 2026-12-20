import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as hb from "harfbuzzjs";
import { FontIo, Ot } from "ot-builder";
import { readCatalog, root } from "./catalogRows";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("../../day-of-the-tentacle-remastered/he/patch.json", import.meta.url));

export const stage = join(root, "stage");
export const digits = /[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*/g;
export const samples = [
  ["New Adventure", "הַרְפַּתְקָה חֲדָשָׁה"],
  ["What's the Baron up to?", "מָה הַבָּרוֹן זוֹמֵם?"],
  ["Go Nelly!", "לְכִי, נֶלִי!"],
  ["Continue", "הֶמְשֵׁךְ"],
];
export const faces = new Map<number, string>([
  [115, "Vinque"],
  [116, "OpenDyslexic"],
  [117, "Fell Roman"],
  [118, "Fell Roman CFF"],
  [10497, "Risque"],
  [10498, "Cartoonist Bold Italic"],
  [10499, "Komika Display"],
  [10500, "Komika Title"],
  [10501, "Chunkfive"],
  [10502, "Goodfish"],
  [10503, "Fell Italic"],
  [10504, "Fell Italic CFF"],
]);

export function mapping(): Record<string, string> {
  const clusters = new Set("אבגדהוזחטיכלמנסעפצקרשתךםןףץ־״׳");
  const texts = [...readCatalog().map((r) => r.hebrew), ...samples.map((s) => s[1])];
  for (const text of texts) for (const s of text.match(digits) ?? []) clusters.add(s);
  assert(clusters.size <= 0x1900, "Private-use glyph range exhausted");
  return Object.fromEntries(
    [...clusters].sort().map((s, i) => [s, String.fromCharCode(0xe000 + i)])
  );
}

export function openFont(data: Uint8Array) {
  return new hb.Font(new hb.Face(new hb.Blob(Uint8Array.from(data).buffer)));
}

export function shape(font: hb.Font, text: string) {
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  const positions = buf.getGlyphPositions();
  return buf.getGlyphInfos().map(({ codepoint }, i) => {
    assert(codepoint, "Unmapped glyph in " + text);
    return { id: codepoint, ...positions[i] };
  });
}

// HarfBuzz expands composites, applies the variable font axes and positions the
// supplied marks. The overlay never infers vowels or alters the source text.
function clusterGlyph(
  source: hb.Font,
  text: string,
  target: string,
  scale: number,
  italic: boolean,
  cff: boolean
) {
  const glyph = new Ot.Glyph();
  glyph.name = "heb" + target.charCodeAt(0).toString(16).toUpperCase();
  const contours: Ot.Glyph.Contour[] = [];
  let advance = 0;
  const { Lead, Follow, Quad, Corner } = Ot.Glyph.PointType;
  for (const { id, xOffset, yOffset, xAdvance } of shape(source, text)) {
    let path: Ot.Glyph.Contour = [];
    let px = 0,
      py = 0;
    const point = (x: number, y: number, kind = Corner) => {
      const sx = x + advance + xOffset + (italic ? 0.17 * (y + yOffset) : 0);
      path.push(
        Ot.Glyph.Point.create(Math.round(sx * scale), Math.round((y + yOffset) * scale), kind)
      );
    };
    for (const { type, values: v } of source.glyphToJson(id)) {
      if (type === "Z") continue;
      if (type === "M") {
        path = [];
        contours.push(path);
      } else if (type === "Q") {
        // Type 2 charstrings use cubic Beziers. Degree elevation is exact.
        if (cff) {
          point((px + 2 * v[0]) / 3, (py + 2 * v[1]) / 3, Lead);
          point((v[2] + 2 * v[0]) / 3, (v[3] + 2 * v[1]) / 3, Follow);
        } else point(v[0], v[1], Quad);
      } else assert.equal(type, "L", "Expected quadratic Noto outlines");
      px = v[v.length - 2];
      py = v[v.length - 1];
      point(px, py);
    }
    advance += xAdvance;
  }
  glyph.geometry = new Ot.Glyph.ContourSet(contours);
  glyph.horizontal = { start: 0, end: Math.round(advance * scale) };
  return glyph;
}

export function build(data: Buffer, idx: number, table: Record<string, string>, source: hb.Font) {
  const sfnt = FontIo.readSfntOtf(data);
  const font = FontIo.readFont(sfnt, Ot.ListGlyphStoreFactory);
  const cmap = font.cmap?.unicode;
  assert(cmap);
  const space = cmap.get(32);
  if (space && !cmap.get(160)) cmap.set(160, space);
  const italic = [10503, 10504, 10498].includes(idx);
  const weight = [10501, 10500, 10499, 10498].includes(idx) ? 700 : 550;
  source.setVariations([new hb.Variation("wght", weight), new hb.Variation("wdth", 100)]);
  const scale = font.head.unitsPerEm / source.face.upem;
  const supplement = [..."¡°"].filter((s) => !cmap.get(s.charCodeAt(0))).map((s) => [s, s]);
  for (const [text, target] of [...Object.entries(table), ...supplement]) {
    const g = clusterGlyph(source, text, target, scale, italic, Ot.Font.isCff(font));
    font.glyphs.items.push(g);
    cmap.set(target.charCodeAt(0), g);
  }
  // Keep the original layout, naming, hint programs, kerning and private tables.
  // Existing glyph IDs stay in place, and new glyphs are appended.
  const compiled = FontIo.writeFont(font);
  for (const tag of [
    "glyf",
    "loca",
    "CFF ",
    "head",
    "hhea",
    "hmtx",
    "maxp",
    "cmap",
    "post",
    "OS/2",
  ]) {
    const value = compiled.tables.get(tag);
    if (value) sfnt.tables.set(tag, value);
  }
  const result = FontIo.writeSfntOtf(sfnt);
  const check = openFont(result);
  for (const c of Object.values(table))
    assert(check.nominalGlyph(c.charCodeAt(0)), idx + " missing " + c);
  return result;
}

if (import.meta.main) {
  const source = openFont(
    readFileSync(
      join(root, "../../day-of-the-tentacle-remastered/he/prototype/fonts/NotoSansHebrew.ttf")
    )
  );
  const table = mapping();
  for (const idx of faces.keys()) {
    const data = readFileSync(join(stage, idx + ".orig"));
    writeFileSync(join(stage, idx + ".ttf"), build(data, idx, table, source));
    console.log("Built font", idx);
  }
  writeFileSync(join(stage, "clusters.json"), JSON.stringify(table));
}
