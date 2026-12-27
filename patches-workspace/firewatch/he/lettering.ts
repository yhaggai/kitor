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

// Use the lettering actually painted on each atlas. Several filename distances
// disagree with the paint, so the original arrow and digits remain untouched.
function entry(id: string) {
  const row = rows.find((r) => r.ids.split(" ").includes(id));
  assert(row, id);
  return displayText(row.english, row.hebrew).trim();
}
function surface(name: string, size: number, logical: number) {
  const canvas = createCanvas(size, size),
    ctx = canvas.getContext("2d");
  ctx.scale(size / logical, size / logical);
  ctx.direction = "rtl";
  function save() {
    writeFileSync(dir + "/" + name + ".png", canvas.toBuffer("image/png"));
  }
  return { ctx, save };
}
const routes = [
  ["BeartoothUp02 BeartoothUp04 BeartoothUp13", "353:374"],
  [
    "ThorofareLookoutUp54 ThorofareLookoutRight47 ThorofareLookoutRight48 ThorofareLookoutUp5 ThorofareLookoutUp62",
    "353:367",
  ],
  ["TowerUp8mi TowerLeft21mi TowerUp16mi TowerLeft06 TowerRight02 TowerLeftNear", "353:354"],
  [
    "LakeRight07mi LakeRight20mi LakeRight15mi LakeUpUnknown LakeLeft05mi LakeUp03mi LakeLeft07mi LakeRight05mi",
    "353:356",
  ],
  ["HawksRestLeft03", "353:442"],
  ["RubyRiverUp02mi RubyRiverUp04mi RubyriverRight02", "353:371"],
  ["PorkPond", "353:699"],
  ["Large_SupplyDropLeft60ft Large_SupplyDropRight02mi Large_SupplyDrop14mi", "353:681"],
  ["Large_Trailhead260mii", "353:999"],
  ["Closed", ""],
];
for (const [variants, id] of routes)
  for (const variant of variants.split(" ")) {
    const name =
      variant === "Closed"
        ? "SignTrailClosed"
        : (variant === "RubyriverRight02" ? "Trailsign_" : "TrailSign_") + variant;
    const { ctx: c, save } = surface(name, 1024, 490);
    function panel(
      x: number,
      y: number,
      w: number,
      h: number,
      text: string,
      size: number,
      ink = "#ffb400",
      base = "#402d27"
    ) {
      c.fillStyle = base;
      c.fillRect(x, y, w, h);
      for (let j = 0; j < h; j += 3) {
        c.fillStyle = j % 2 ? "#edb65c08" : "#1709000b";
        c.fillRect(x, y + j, w, 1.5);
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = ink;
      c.font = "bold " + size + "px FirewatchHebrew";
      c.fillText(text, x + w / 2, y + h / 2 - 2, w - 7);
    }
    const white = "#eee9e5",
      title = id ? entry(id) : "";
    if (!id) {
      panel(121, 21, 218, 48, withoutNiqqud("סַכָּנָה!"), 43, "#e76b30");
      panel(14, 78, 429, 77, withoutNiqqud("הַשְּׁבִיל סָגוּר"), 64, "#ead2a6");
      panel(66, 168, 332, 35, withoutNiqqud("זְהִירוּת, אַבָנִים מִדַּרְדְּרוֹת"), 24, "#e76b30");
    } else if (variant.startsWith("Large")) {
      panel(103, 42, 317, 69, entry("668:169"), 35, "#392719", "#ffb400");
      panel(99, 122, 328, 56, id === "353:999" ? withoutNiqqud("תְּחִלַּת הַשְּׁבִיל") : title, 42);
      panel(22, 136, 62, 20, variant.endsWith("ft") ? "רגל" : "מייל", 15, white);
    } else if (variant === "PorkPond") panel(45, 34, 365, 83, title, 63, "#e6ae15");
    else if (variant === "HawksRestLeft03") {
      panel(80, 28, 330, 53, title, 45, "#ffda72");
      panel(142, 87, 65, 37, "מייל", 26, "#ffda72");
    } else {
      const tower = variant.startsWith("Tower"),
        lookout = variant.startsWith("Thorofare");
      if (tower || lookout) {
        const parts = title.split(" ");
        panel(101, 28, 329, 61, parts.slice(3).join(" "), 49, white);
        panel(158, 92, 255, 30, parts.slice(0, 3).join(" "), 22);
      } else panel(86, 47, 353, 62, title, 46);
      const x = variant.startsWith("Beartooth") ? 16 : 24;
      const unitY =
        variant === "RubyriverRight02"
          ? 112
          : (variant.startsWith("Lake") && variant !== "LakeUp03mi") || variant === "TowerLeft21mi"
            ? 109
            : variant === "TowerLeftNear"
              ? 106
              : 102;
      panel(x, unitY, 64, 20, variant.endsWith("Near") ? "רגל" : "מייל", 15, white);
    }
    save();
  }

for (const [name, id, size, style] of [
  ["NoteRonDave", "353:535", 1024, "dave"],
  ["NoteRonDave2", "353:639", 1024, "ron"],
  ["NoteRonDave3", "353:498", 2048, "dave"],
  ["NoteRonDave4", "353:545", 2048, "ron"],
  ["NoteRonDave5", "353:559", 2048, "dave"],
  ["NoteRonDave6", "353:603", 2048, "ron"],
  ["Doc_FirefighterLetter", "353:598", 2048, "print"],
] as const) {
  const { ctx: c, save } = surface(name, size, 350);
  const ron = style === "ron",
    print = style === "print";
  const left = print ? 30 : ron ? 48 : 66,
    right = print ? 249 : 344,
    top = print ? 52 : ron ? 20 : 6,
    bottom = print ? 255 : 345;
  c.fillStyle = print ? "#f2eee6" : ron ? "#dab78b" : "#fbe7c8";
  c.fillRect(left, top, right - left, bottom - top);
  const width = right - left - 12,
    body = entry(id);
  let lines: string[] = [],
    font = print ? 9 : 19;
  for (; font >= 5; font -= 0.25) {
    c.font = font + "px " + (print ? "FirewatchHebrew" : "Hand, FirewatchHebrew");
    lines = [];
    for (const paragraph of body.split(/\s*\n\s*/)) {
      let line = "";
      for (const token of paragraph.split(/\s+/)) {
        if (line && c.measureText(line + " " + token).width > width) {
          lines.push(line);
          line = "";
        }
        line += (line ? " " : "") + token;
      }
      lines.push(line);
    }
    if (lines.length * font * 1.32 < bottom - top - 8) break;
  }
  assert(font >= 5, name);
  const spacing = Math.min(font * 1.52, (bottom - top - 8) / lines.length);
  c.textAlign = "right";
  for (const [i, line] of lines.entries()) {
    const y = top + 3 + (i + 1) * spacing;
    if (!print) {
      c.fillStyle = "#626f7640";
      c.fillRect(left, y + 1, right - left, 0.6);
    }
    c.direction = /^[0-9]/.test(line) ? "ltr" : "rtl";
    c.fillStyle = print ? "#292525" : ron ? "#523950" : "#233762";
    c.fillText(line, right - 6, y, width);
  }
  console.log(name, font, lines.length);
  save();
}
