import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import ot from "opentype.js";

const font = ot.parse(Uint8Array.from(readFileSync("build/FranHebrew.otf")).buffer);
const pairs: Record<string, string> = JSON.parse(readFileSync("build/clusters.json", "utf8"));
const labels = [..."אבגדהוזחטיכלמנסעפצקרשתךםןףץ", ...Object.keys(pairs)];
const bounds = [];
const body = font.charToGlyph("ח").getBoundingBox().y2;
const unit = 64 / font.unitsPerEm;
const code = (s: string) => s.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0");
for (let page = 0; page * 100 < labels.length; page++) {
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1060"><rect width="100%" height="100%" fill="#fffdf7"/>';
  for (const [i, label] of labels.slice(page * 100, page * 100 + 100).entries()) {
    const char = pairs[label] ?? label;
    const glyph = font.charToGlyph(char);
    const box = glyph.getBoundingBox();
    if (!glyph.index || box.x2 <= box.x1 || box.y2 <= box.y1) throw Error("Missing " + label);
    bounds.push({ label, code: code(char), ...box });
    const x = (i % 10) * 120 + 60,
      y = Math.floor(i / 10) * 106 + 56;
    const left = x - ((box.x1 + box.x2) * unit) / 2;
    svg +=
      '<path stroke="#c9d6d8" d="M' +
      (x - 55) +
      " " +
      y +
      "h110 M" +
      (x - 55) +
      " " +
      (y - unit * body) +
      'h110"/>';
    svg += glyph.getPath(left, y, 64).toSVG(2);
    svg +=
      '<text text-anchor="middle" fill="#44566a" font-family="Arial" font-size="11" x="' +
      x +
      '" y="' +
      (y + 32) +
      '">U+' +
      code(char) +
      "</text>";
    svg +=
      '<text text-anchor="middle" font-family="Arial" font-size="10" x="' +
      x +
      '" y="' +
      (y + 44) +
      '">' +
      [...label].map(code).join(" ") +
      "</text>";
  }
  writeFileSync("build/glyphs-" + page + ".png", new Resvg(svg + "</svg>").render().asPng());
}
writeFileSync("build/bounds.json", JSON.stringify(bounds, null, 2));
console.log("Checked", bounds.length, "glyph outlines");
