import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import sharp from "sharp";
import { catalog } from "./catalog.ts";

const game = `${process.argv[2]}/`;
assert(game.startsWith("/tmp/satinav-build/"));
const read = (p: string) => readFileSync(`../${p}`, "utf8");
const base = `${process.env.HOME}/Library/Application Support/Steam/steamapps/common/TheDarkEye Cos/Satinav.app/Contents/Resources/`;
const manifest = read("pristine.sha256");
function pristine(path: string) {
  const b = readFileSync(base + path);
  assert(
    manifest.includes(
      `${createHash("sha256").update(b).digest("hex")}  ./Satinav.app/Contents/Resources/${path}\n`
    )
  );
  return b.toString();
}
const data = catalog();
const indices = JSON.parse(readFileSync("indices.json", "utf8"));
const choices: { id: string; chapter: number; line: number; source?: string }[] = JSON.parse(
  readFileSync("choice-lines.json", "utf8")
);
const sources = new Map(parse(read("translation-catalog.csv")).map(([key, en]) => [key, en]));
const entries: string[] = [],
  files = new Set<string>();
const cache = new Map<string, string>();
async function add(key: string, index: number, token: string) {
  const he = data.get(key);
  assert(he, key);
  const control = he.match(/<[^>]*>|\{[^}]*\}/g) ?? [];
  if (!he.endsWith(control.join(""))) {
    console.log("Dynamic text retained", key);
    return;
  }
  const text = he.slice(0, he.length - control.join("").length);
  const width = index ? 1060 : 720;
  const identity = `${width}:${text}`;
  if (!cache.has(identity)) {
    const file = `kitor-he-${cache.size}.png`;
    const info = await sharp({
      text: {
        text: `<span foreground="white">${text.replaceAll("&", "&amp;")}</span>`,
        font: "Arial 34",
        width,
        wrap: "word",
        align: "center",
        spacing: 6,
        rgba: true,
      },
    })
      .extend({ top: 3, bottom: 3, left: 4, right: 4, background: "#00000000" })
      .png()
      .toFile(game + file);
    files.add(file);
    cache.set(identity, `${JSON.stringify(file)},${info.width},${info.height}`);
  }
  entries.push(`{${index},"${token}","${control.join("")}",${cache.get(identity)}}`);
}
for (const [id, index] of Object.entries<number>(indices))
  await add(`text/${id}`, index, `KT${id}`);
const scripts = new Map<string, string>();
for (let chapter = 1; chapter <= 5; chapter++) {
  const file = `lua/1_Game/chapter_${chapter}_dialogue_structure.lua`;
  const lines = pristine(file).split("\n");
  for (const r of choices.filter((c) => c.chapter === chapter)) {
    r.source = sources.get(`choice/${r.id}`);
    const i = r.line - 1,
      marker = `KC${r.chapter}X${i}`;
    assert.equal(lines[i].match(/english\s*=\s*"([^"]*)"/)?.[1], r.source);
    await add(`choice/${r.id}`, 0, marker);
    lines[i] = lines[i].replace(`"${r.source}"`, `"${marker}"`);
  }
  scripts.set(file, lines.join("\n"));
}
const overlay = `\ndo\nlocal entries={${entries.join(",\n")}}\n${readFileSync("package-overlay.lua", "utf8")}\nend\n`;
for (const file of ["lua/voices_EN.lua", "lua/io.lua"]) scripts.set(file, pristine(file) + overlay);
writeFileSync(
  "/tmp/satinav-build/overlay-files.json",
  JSON.stringify({ files: [...files], scripts: [...scripts.keys()] })
);
for (const [file, body] of scripts) writeFileSync(game + file, body);
console.log(entries.length, files.size);
