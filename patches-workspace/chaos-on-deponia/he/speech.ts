import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { catalog, catalogPath } from "./catalog.ts";
import { lettering } from "./lettering.ts";
import { checksum } from "./original-text.ts";
import { speechColor, speechStyles } from "./speech-styles.ts";
import { out } from "./staging.ts";

const read = (name: string) => fs.readFileSync(join(out, name), "utf8");
const buttons = new Set(
  Array.from(read("renderer/button-items.lua").matchAll(/^\[(\d+)\]/gm), (m) => Number(m[1]))
);
const ids = new Set<string>();
const voices = new Map<number, string>();
for (const line of read("export.tsv").split("\n")) {
  const [kind, , key, , lang, , sound] = line.split("\t");
  if (kind === "T" && lang === "1" && sound) voices.set(Number(key), sound);
}
for (const file of [
  "subtitles/extended.csv",
  "subtitles/translation-catalog.csv",
  "commentary.csv",
]) {
  for (const m of read(file).matchAll(/^"(\d+)",/gm)) ids.add(m[1]!);
}
assert.equal(ids.size, 18698);
assert.equal(speechStyles.size, 17404);
const sprites = new Map<string, { name: string; width: number; height: number; size: number }>();
const output: string[] = [];
const evidence = ["id\trole\tfont\tcolor\twidth\theight\tsize\timage"];
for (const [index, key, en, he] of catalog(catalogPath, join(out, "export.tsv"))) {
  const id = Number(key);
  if (id === 122360 || !ids.has(String(key)) || buttons.has(id)) continue;
  const sound = voices.get(id) ?? "";
  const commentary = sound.includes("/dev_comment/");
  const value = String(he);
  const timing = value.match(/<p(?:a|\d+m?s?)>$/)?.[0] ?? "";
  const text = value.slice(0, value.length - timing.length);
  assert(!/[<>{}]/.test(text), String(key));
  const style = speechStyles.get(id);
  const color = commentary && !style ? "#ffffff" : speechColor(id, style?.role);
  const maxWidth = commentary ? 1600 : 790;
  const group = JSON.stringify([text, color, maxWidth]);
  let sprite = sprites.get(group);
  if (!sprite) {
    for (let size = 32; size >= 20; size--) {
      const image = await lettering(text, color, maxWidth, size);
      const { width, height } = await sharp(image).metadata();
      if (width > maxWidth + 10 || height > (commentary ? 360 : 240)) continue;
      const name =
        "kitor-he/" + createHash("sha256").update(image).digest("hex").slice(0, 24) + ".png";
      const dest = join(out, "renderer", name);
      if (!fs.existsSync(dest)) fs.writeFileSync(dest, image, { flag: "wx" });
      assert(fs.readFileSync(dest).equals(image));
      sprite = { name, width, height, size };
      sprites.set(group, sprite);
      break;
    }
  }
  assert(sprite, "No suitable layout for " + id);
  const mask = (text.replace(/[^א-ת ]/gu, "").trim() || "א") + timing;
  output.push(
    "[" +
      key +
      "]={" +
      [
        index,
        checksum(String(en)),
        JSON.stringify(mask),
        JSON.stringify(sprite.name),
        sprite.width,
        sprite.height,
        commentary ? -2 : 0,
        0,
      ].join(",") +
      "},"
  );
  evidence.push(
    [
      key,
      style?.role ?? "unverified",
      style?.style ?? "fallback",
      color,
      sprite.width,
      sprite.height,
      sprite.size,
      sprite.name,
    ].join("\t")
  );
  if (output.length % 1000 === 0) console.log(output.length, sprites.size);
}
assert.equal(output.length, 18069);
fs.writeFileSync(join(out, "renderer/speech-items.lua"), output.join("\n") + "\n");
fs.writeFileSync(join(out, "renderer/speech.tsv"), evidence.join("\n") + "\n");
