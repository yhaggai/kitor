import assert from "node:assert/strict";
import type { Font } from "opentype.js";
import sharp from "sharp";
import { visualClusters } from "./rtl.ts";

const groups: [number[], string][] = [
  [[3537, 3538, 14383, 14384, 14385], "טְעִינַת מִשְׂחָק"],
  [[3539, 3540], "מִשְׂחָק חָדָשׁ"],
  [[3541, 3542, 17048, 17049], "הַגְדָּרוֹת"],
  [[3543, 3544, 7143, 7307, 7308], "יְצִיאָה"],
  [[14380, 14381, 14382], "שְׁמִירַת מִשְׂחָק"],
  [[15810, 15811, 15812], "מְחִיקָה"],
  [[15813, 15814, 15815], "שְׁמִירָה"],
  [[15807, 15808, 15787, 15788, 15789], "בִּטּוּל"],
  [[15791, 15792, 15793], "טְעִינָה"],
  [[15803, 15804, 15805], "כֵּן"],
  [[15800, 15801, 15802], "לֹא"],
  [[10407, 10408, 10409], "לוֹבִּי"],
  [[10410, 10411, 10412], "גַּג"],
  [[10413, 10414, 10415], "גֵּ'יסוֹן גְּרַנְט"],
];
export const menu = new Map<number, string>();
for (const [ids, label] of groups)
  for (const id of ids) {
    assert(!menu.has(id));
    menu.set(id, label);
  }

// Preserve every record boundary, including for sequential sprite readers.
export function pack(pixels: Buffer, width: number, size: number) {
  const runs: { start: number; count: number; repeat: boolean }[] = [];
  const at = (i: number) => pixels.readUInt32LE(i * 4);
  for (let i = 0; i < pixels.length / 4; ) {
    const start = i;
    const end = Math.min(i + 127, i + width - (i % width));
    const repeated = (j: number) => j + 1 < end && at(j) === at(j + 1);
    const repeat = repeated(i);
    i++;
    if (repeat) while (i < end && at(i) === at(start)) i++;
    else while (i < end && !repeated(i)) i++;
    runs.push({ start, count: i - start, repeat });
  }
  let extra = size - runs.reduce((n, r) => n + 1 + (r.repeat ? 4 : r.count * 4), 0);
  assert(extra >= 0);
  let repeatBudget = Math.min(
    Math.floor(extra / 5),
    runs.reduce((n, r) => n + (r.repeat ? r.count - 1 : 0), 0)
  );
  extra -= 5 * repeatBudget;
  const out = Buffer.alloc(size);
  let pos = 0;
  for (const { start, count, repeat } of runs) {
    const split = Math.min(count - 1, repeat ? repeatBudget : extra);
    if (repeat) repeatBudget -= split;
    else extra -= split;
    for (let i = 0; i < split; i++) {
      out[pos++] = 0;
      pos = out.writeUInt32LE(at(start + i), pos);
    }
    out.writeInt8((repeat ? -1 : 1) * (count - split - 1), pos++);
    const length = repeat ? 1 : count - split;
    for (let i = 0; i < length; i++) pos = out.writeUInt32LE(at(start + split + i), pos);
  }
  assert.equal(pos, size);
  return out;
}

export async function drawButton(
  data: Buffer,
  offset: number,
  sprite: number,
  state: string,
  label: string,
  font: Font,
  glyphs: Map<string, string>
) {
  assert.deepEqual([...data.subarray(offset, offset + 4)], [4, 0, 255, 1]);
  const w = data.readUInt16LE(offset + 4),
    h = data.readUInt16LE(offset + 6);
  assert(w >= 102 && w <= 215 && h >= 35 && h <= 51);
  const metal = w <= 105;
  const lift = sprite >= 10407 && sprite <= 10415;
  const active = state !== "normal";
  const depressed = state === "pressed";
  const left = (w - 163) / 2;
  const inset = sprite === 17048 || sprite === 17049;
  const center = inset ? 56 : w / 2;
  const inner = metal ? w - 30 : lift ? 146 : inset ? 100 : w - 12;
  const text = visualClusters(label)
    .map((c) => glyphs.get(c) ?? c)
    .join("");
  const path = font.getPath(text, 0, 0, metal || lift ? 19 : 24);
  const { x1, x2, y1, y2 } = path.getBoundingBox();
  const scale = Math.min(1, inner / (x2 - x1), (metal ? 25 : h - 6) / (y2 - y1));
  const ink = lift
    ? active
      ? "#f6ffd8"
      : "#bcff71"
    : metal
      ? active
        ? "#ff8c52"
        : "#fff4dd"
      : active
        ? "#bf3009"
        : "#281f12";
  const surface = lift
    ? `<rect width="100%" height="100%" fill="#504c3e"/><rect x="${left}" y="5" width="163" height="31" fill="#35372e" stroke="${ink}" stroke-width="2"/>`
    : metal
      ? `<rect x="3" y="5" width="${w - 6}" height="${h - 10}" rx="9" fill="#211c22" stroke="#938488" stroke-width="2"/><rect x="8" y="9" width="${w - 16}" height="${h - 18}" rx="5" fill="${depressed ? "#211c22" : "#473e45"}" stroke="#706269"/>`
      : inset
        ? `<rect x="5" y="4" width="102" height="32" fill="url(#paper)"/>`
        : `<rect width="${w}" height="100%" fill="url(#paper)"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="paper" x2="0%" y2="100%"><stop stop-color="#968059"/><stop offset=".52" stop-color="#e0c991"/><stop offset="1" stop-color="#947d56"/></linearGradient></defs>
    ${surface}
    <path fill="${ink}" transform="translate(${center} ${h / 2 + (depressed ? 1 : 0)}) scale(${scale}) translate(${-(x1 + x2) / 2} ${-(y1 + y2) / 2})" d="${path.toPathData(3)}"/></svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < pixels.length; i += 4)
    [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
  const packed = pack(pixels, w, data.readUInt32LE(offset + 8));
  packed.copy(data, offset + 12);
  return packed.length;
}

// gOptions uses a single full-screen sprite. The sliders, text and clickable
// controls are separate AGS objects and retain their original coordinates.
export async function drawSettings(
  data: Buffer,
  plain: boolean,
  font: Font,
  glyphs: Map<string, string>
) {
  const at = 86361361 + 1441929405;
  assert.equal(data.subarray(at, at + 12).toString("hex"), "0400ff0180026801154c0b00");
  const title = menu.get(3541)!;
  const text = visualClusters(plain ? title.replace(/\p{M}/gu, "") : title)
    .map((c) => {
      const code = glyphs.get(c);
      assert(code, c);
      return code;
    })
    .join("");
  const path = font.getPath(text, 0, 0, 20);
  const { x1, x2, y1, y2 } = path.getBoundingBox();
  assert(x2 - x1 < 116 && y2 - y1 < 28);
  const frame = (x: number, y: number, w: number, h: number, fill: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#120f15" stroke="#8b7b80"/>
    <rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="5" fill="${fill}" stroke="#61545b"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">
    <defs>
    <linearGradient id="panel" x2="0%" y2="100%"><stop stop-color="#352e38"/><stop offset="1" stop-color="#15131a"/></linearGradient>
    <linearGradient id="key" x2="0%" y2="100%"><stop stop-color="#574953"/><stop offset="1" stop-color="#352d37"/></linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#panel)"/>
    <rect x="13" y="31" width="614" height="315" rx="15" fill="none" stroke="#776870"/>
    ${frame(250, 10, 140, 44, "#0c1018")}
    <path fill="#fff4dd" transform="translate(${320 - (x1 + x2) / 2} ${32 - (y1 + y2) / 2})" d="${path.toPathData(3)}"/>
    ${[100, 138, 176, 214]
      .map(
        (y) =>
          frame(134, y - 18, 106, 36, "url(#key)") +
          `<rect x="376" y="${y - 6}" width="205" height="12" rx="3" fill="#090b12" stroke="#50434c"/>`
      )
      .join("")}
    ${frame(265, 275, 110, 41, "url(#key)")}
    </svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < pixels.length; i += 4)
    [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
  const packed = pack(pixels, 640, data.readUInt32LE(at + 8));
  packed.copy(data, at + 12);
  return [at + 12, packed.length] as const;
}
