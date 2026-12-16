import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { translation } from "./catalog.ts";
import { type Face, surface } from "./font.ts";

const dir = "out/TreeHE/";
mkdirSync(dir, { recursive: true });
copyFileSync("node_modules/@fontsource/heebo/LICENSE", dir + "Heebo-LICENSE");
const rows: string[] = [],
  hash = createHash("sha256");
function render(name: string, he: string, limit: number, face: Face = "regular") {
  const { ctx } = surface(16, 16, 60, face);
  const width = (s: string) => ctx.measureText(s).width;

  const lines: string[] = [];
  for (const para of he.trim().split("\n")) {
    let line = "";
    for (const word of para.match(/ *[^ ]+| +$/g) ?? []) {
      if (line && width(line + word) > limit) {
        lines.push(line);
        line = word.trimStart();
      } else line += word;
    }
    lines.push(line);
  }
  assert.equal(lines.join(" ").trim(), he.trim().replaceAll("\n", " "), name);
  const w = Math.ceil(Math.max(...lines.map(width))) + 32;
  const h = lines.length * 88 + 12;
  assert(w < 4096 && h < 4096, name);
  const { canvas, draw } = surface(w, h, 60, face);
  lines.forEach((s, i) => {
    draw(s, w / 2, 67 + i * 88);
  });
  const png = canvas.toBuffer("image/png");
  writeFileSync(dir + name + ".png", png);
  hash.update(name).update(png);
}
const keys = new Map<string, string>();
function ui(en: string, he: string, face: Face) {
  const key = en.trim();
  if (keys.has(key)) {
    assert.equal(keys.get(key), he.trim());
    return;
  }
  const name = "ui" + keys.size;
  keys.set(key, he.trim());
  render(name, he, he.length > 800 ? 3150 : he.length > 115 ? 1450 : 2200, face);
  rows.push(["U", name, Buffer.from(key).toString("base64")].join("\t"));
}
const catalog: { font: number; en: string; he: string | null }[] = JSON.parse(
  readFileSync("out/ui-catalog.json", "utf8")
);
for (const { en, he, font } of catalog)
  if (he) ui(en, he, font === 150 ? "bold" : font === 1284 ? "italic" : "regular");
for (const row of readFileSync("dynamic.tsv", "utf8").trimEnd().split(/\r?\n/)) {
  const [en, original] = row.split("\t");
  const he =
    en === "@en"
      ? original
      : translation("dynamic/" + en, "dynamic", en === "@he" ? "Hebrew  ·  F8" : en);
  assert(en && he);
  ui(en, he, en.startsWith("@") ? "regular" : "bold");
}
const subs: { id: string; he: string; duration: string; speaker: string }[] = JSON.parse(
  readFileSync("out/inventory.json", "utf8")
);
assert.equal(subs.length, 96);
for (const { id, he, duration, speaker } of subs) {
  render(id, he, 1860);
  rows.push(["S", id, duration, speaker].join("\t"));
}
const manifest = rows.join("\n") + "\n";
writeFileSync(dir + "labels.tsv", manifest);
console.log(keys.size, subs.length, hash.update(manifest).digest("hex"));
