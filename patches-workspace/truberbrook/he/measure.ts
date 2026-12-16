import { clusters, glyph } from "./glyph.ts";

console.log(clusters.length);
for (const s of ["א", "ב", "מ", "ל", "ךְ", "אֲ", "שֶׁ", "שׁ", "שֵׁ", "שְׁ", "י", "ע", "עִ"]) {
  const { pixels, ...g } = glyph(s);
  console.log(s, g);
}
