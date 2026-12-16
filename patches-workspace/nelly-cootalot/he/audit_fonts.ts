import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, Path2D, type SKRSContext2D } from "@napi-rs/canvas";
import type { Font } from "harfbuzzjs";
import { root } from "./catalogRows";
import { digits, faces, mapping, openFont, samples, shape, stage } from "./fonts";

const table: Record<string, string> = JSON.parse(
  readFileSync(join(stage, "clusters.json"), "utf8")
);
assert.deepEqual(table, mapping(), "Rebuild fonts first");
const audit = join(root, "audit");
mkdirSync(audit, { recursive: true });

// Draw the actual font paths without system substitution, even when the
// original and patched files have identical internal font family names.
function paint(
  d: SKRSContext2D,
  font: Font,
  text: string,
  size: number,
  x: number,
  y: number,
  alignment = 0
) {
  const run = shape(font, text);
  const scale = size / font.face.upem;
  d.save();
  d.translate(x, y);
  d.scale(scale, -scale);
  d.translate(-alignment * run.reduce((n, g) => n + g.xAdvance, 0), 0);
  for (const g of run) {
    d.save();
    d.translate(g.xOffset, g.yOffset);
    d.fill(new Path2D(font.glyphToPath(g.id)));
    d.restore();
    d.translate(g.xAdvance, g.yAdvance);
  }
  d.restore();
}

function sheet(width: number, height: number) {
  const canvas = createCanvas(width, height);
  const d = canvas.getContext("2d");
  d.fillStyle = "white";
  d.fillRect(0, 0, width, height);
  d.fillStyle = "#111827";
  return { canvas, d };
}

const preview = sheet(1100, 1070);
preview.d.font = "16px Arial";
preview.d.fillText("Offline comparison     /     32 px", 12, 25);
preview.d.fillText("Original", 320, 25);
preview.d.fillText("Hebrew (Noto Sans Hebrew)", 797, 25);
const csv = ["font,cluster,codepoints,private,left,top,right,bottom,advance"];
const code = (ch: string) => ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0");

for (const [n, [idx, name]] of [...faces].entries()) {
  const orig = openFont(readFileSync(join(stage, idx + ".orig")));
  const font = openFont(readFileSync(join(stage, idx + ".ttf")));
  const baseline = 100 + n * 80;
  const p = preview.d;
  p.fillStyle = "#c2d3de";
  p.fillRect(200, baseline, 890, 1);
  p.fillStyle = "#111827";
  p.fillText(name, 10, baseline - 8);
  const [en, he] = samples[n % samples.length];
  // The four short preview samples are single runs with no embedded LTR spans.
  const visual = [...he.replace(digits, (s) => table[s])].reverse().join("");
  paint(p, orig, en, 32, 205, baseline);
  paint(p, font, visual, 32, 1080, baseline, 1);

  const entries = Object.entries(table);
  const cols = 14;
  const { canvas, d } = sheet(cols * 87, 30 + Math.ceil(entries.length / cols) * 85);
  const scale = 42 / font.face.upem;
  const bounds = (value: string) => {
    const id = font.nominalGlyph(value.charCodeAt(0));
    assert(id, idx + " missing " + code(value));
    const ext = font.glyphExtents(id);
    assert(ext?.width && ext.height, idx + " empty " + code(value));
    return [
      Math.floor(ext.xBearing * scale),
      Math.floor(-ext.yBearing * scale),
      Math.ceil((ext.xBearing + ext.width) * scale),
      Math.ceil(-(ext.yBearing + ext.height) * scale),
      Number((font.glyphHAdvance(id) * scale).toFixed(3)),
    ];
  };
  const height = -bounds(table["ח"])[1];
  d.font = "11px Consolas";
  d.fillText(
    `${idx} ${name} | 42px | baseline blue | body ${height}px | Hebrew code points abbreviated 05xx`,
    8,
    16
  );
  d.textAlign = "center";
  for (const [i, [cluster, value]] of entries.entries()) {
    const x = (i % cols) * 87,
      y = Math.floor(i / cols) * 85 + 74;
    const box = bounds(value);
    const codes = [...cluster].map(code);
    csv.push([idx, cluster, codes.join(" "), code(value), ...box].join(","));
    assert(box[1] > -45 && box[3] < 22, idx + " " + cluster + " bounds " + box);
    d.fillStyle = "#e5d2b7";
    d.fillRect(x, y - height, 87, 1);
    d.fillStyle = "#b6d6f8";
    d.fillRect(x, y, 87, 1);
    d.fillStyle = "#111827";
    paint(d, font, value, 42, x + 43, y, 0.5);
    d.fillStyle = "#344054";
    d.fillText(codes.map((c) => c.slice(2)).join(" "), x + 43, y + 30);
  }
  writeFileSync(join(audit, idx + ".png"), canvas.toBuffer("image/png"));
}
preview.d.fillText(
  "Hebrew italic and bold italic faces pending. Slanted prototypes shown for layout only.",
  12,
  1030
);
writeFileSync(join(root, "preview.jpg"), preview.canvas.toBuffer("image/jpeg", 95));
writeFileSync(join(audit, "bounds.csv"), csv.join("\n") + "\n");
console.log("Audited", csv.length - 1, "glyphs");
