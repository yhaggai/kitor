import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { parse } from "csv-parse/sync";
import { displayText, withoutNiqqud } from "./glyph.ts";

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const decoder = createRequire(import.meta.url)("wawoff2");
for (const script of ["hebrew", "latin"])
  assert(
    GlobalFonts.register(
      Buffer.from(
        await decoder.decompress(
          readFileSync(
            "node_modules/@fontsource/gveret-levin/files/gveret-levin-" +
              script +
              "-400-normal.woff2"
          )
        )
      ),
      "Hand"
    )
  );
const rows: { ids: string; english: string; hebrew: string }[] = parse(
  readFileSync("catalog.csv"),
  { columns: true }
);
for (const [name, size, left, top, right, bottom, id] of [
  ["cavegateSign", 2048, 39, 20, 363, 174, ""],
  ["researchfenceSign", 2048, 52, 20, 353, 175, ""],
  ["NoteFromTeens", 1024, 85, 12, 437, 404, "353:625"],
  ["Doc_BrianRangerNote", 2048, 33, 17, 291, 421, "353:531"],
] as const) {
  const canvas = createCanvas(size, size),
    c = canvas.getContext("2d");
  c.scale(size / 440, size / 440);
  const cave = name === "cavegateSign",
    teens = id === "353:625";
  c.fillStyle = id ? (teens ? "#fbf8f1" : "#d8c5ab") : cave ? "#ffb900" : "#628f58";
  c.fillRect(left, top, right - left, bottom - top);
  let seed = 317;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 70000; i++) {
    c.fillStyle = random() < 0.5 ? "#40200a09" : "#ffffff0b";
    c.fillRect(
      left + random() * (right - left - 2),
      top + random() * (bottom - top - 1),
      random() * 2,
      random()
    );
  }
  c.direction = "rtl";
  if (!id) {
    c.textAlign = "center";
    c.fillStyle = cave ? "#130e07" : "#f2f1ea";
    const lines = cave
      ? ([
          ["הַמְּעָרוֹת סְגוּרוֹת", 41, 65],
          ["אֶפְשָׁר לְקַבֵּל מַפְתֵּחַ", 22, 109],
          ["בְּתַחֲנַת הַפַּקָּחִים", 22, 136],
          ["דּוּבּוֹיְס, וַיוֹמִינְג", 18, 161],
        ] as const)
      : ([
          ["אֵין", 51, 65],
          ["כְּנִיסָה", 64, 126],
          ["18 USC § 1863", 21, 163],
        ] as const);
    for (const [s, font, y] of lines) {
      c.direction = y === 163 ? "ltr" : "rtl";
      c.font = "bold " + font + "px FirewatchHebrew";
      c.fillText(y === 161 ? s : withoutNiqqud(s), 201, y, right - left - 8);
    }
    if (cave) c.fillRect(48, 78, 305, 4);
  } else {
    if (teens)
      for (let y = 49; y < bottom; y += 12.34) {
        c.fillStyle = "#9998d5";
        c.fillRect(left, y, right - left, 0.65);
      }
    const row = rows.find((r) => r.ids.split(/[|,; ]/).includes(id))!;
    const content = displayText(row.english, row.hebrew)
      .replace(
        "55 Foxtrot Lane North Platte Nebraska 69101.",
        "\n55 Foxtrot Lane\nNorth Platte Nebraska 69101\n"
      )
      .trim()
      .split(/\s*\n\s*/);
    c.textAlign = "right";
    const width = right - left - 14;
    let font = teens ? 21 : 16,
      lines: string[] = [];
    for (; font > 8; font -= 0.25) {
      c.font = font + "px Hand, FirewatchHebrew";
      lines = [];
      for (const p of content) {
        let line = "";
        for (const word of p.split(/\s+/)) {
          if (line && c.measureText(line + " " + word).width > width) {
            lines.push(line);
            line = "";
          }
          line += (line ? " " : "") + word;
        }
        lines.push(line);
      }
      if (lines.length <= (teens ? 14 : 21)) break;
    }
    assert(font > 8);
    for (const [i, line] of lines.entries()) {
      c.direction = /^[A-Za-z0-9]/i.test(line) ? "ltr" : "rtl";
      const y = teens ? (i ? 73 + i * 24.68 : 47) : 37 + i * 18.6;
      assert(y < bottom - 4);
      c.fillStyle = teens ? (i === lines.length - 1 ? "#c72228" : "#211c26") : "#30344a";
      c.font = (teens && !i ? 29 : font) + "px Hand, FirewatchHebrew";
      c.fillText(line, right - 7, y, width);
      if (teens && i === 0) {
        c.fillStyle = "#ce2426";
        c.fillRect(right - 142, 54, 127, 1.6);
      }
    }
    console.log(name, font, lines.length);
  }
  writeFileSync(dir + "/" + name + ".png", canvas.toBuffer("image/png"));
  const preview = createCanvas(440, 440);
  preview.getContext("2d").drawImage(canvas, 0, 0, 440, 440);
  writeFileSync(dir + "/" + name + "-preview.png", preview.toBuffer("image/png"));
}
