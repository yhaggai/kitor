import { encodeVisual } from "./render-hebrew.ts";

// Measured bounds for the opening cinematic at the tested 1280 × 720 layout.
// Keep each generated word below the smallest observed no-wrap width.
interface WrapBounds {
  fits: number;
  wraps: number;
}

const centered: WrapBounds = { fits: 1187, wraps: 1195 };
const observedBounds = new Map<string, WrapBounds>([
  // A stock line fit at 736 advance units, while adding the next word took 838 and wrapped.
  ["video\\introd_8.trs\\2026", { fits: 736, wraps: 838 }],
  ["video\\ks_1.trs\\2036", { fits: 753, wraps: 847 }],
]);
const ordinarySpace = 0x20;
const protectedSpace = 0xa0;

export function cinematicWidth(font: Buffer): (text: Buffer) => number {
  const count = font.readUInt32LE(4);
  const metricsAt = 26 + (font.readUInt32LE(8) + 1) * 2;
  if (font.readUInt32LE(0) !== 5 || metricsAt + count * 16 !== font.length) {
    throw new Error("Expected the native cinematic font metrics");
  }
  const advances = Array.from({ length: 256 }, (_, byte) => {
    const glyph = font.readUInt16LE(26 + byte * 2);
    return glyph >= count ? 0 : font.readUInt16LE(metricsAt + glyph * 16 + 12);
  });
  return (text) => text.reduce((total, byte) => total + advances[byte], 0);
}

function keepLineTogether(line: Buffer): Buffer {
  return Buffer.from(line.map((byte) => (byte === ordinarySpace ? protectedSpace : byte)));
}

function fitLines(
  logical: string,
  width: (bytes: Buffer) => number,
  fits: number,
  encode: (text: string) => Buffer
) {
  const words = logical.trim().split(/\s+/u);
  const boundaries = [0];
  const encodeLine = (start: number, end: number) => encode(words.slice(start, end).join(" "));
  let start = 0;
  while (start < words.length) {
    let end = start + 1;
    if (width(encodeLine(start, end)) > fits)
      throw new Error("Single subtitle word exceeds the measured wrap width");
    while (end < words.length && width(encodeLine(start, end + 1)) <= fits) end++;
    boundaries.push(end);
    start = end;
  }
  for (let i = 1; i < boundaries.length - 1; i++) {
    const previous = boundaries[i - 1];
    const following = boundaries[i + 1];
    let best = Number.POSITIVE_INFINITY;
    for (let cut = previous + 1; cut < following; cut++) {
      const a = width(encodeLine(previous, cut));
      const b = width(encodeLine(cut, following));
      if (a > fits || b > fits) continue;
      const clausePenalty = /[,:;.!?]$/u.test(words[cut - 1]) ? 0 : 80;
      const score = Math.abs(a - b) + clausePenalty;
      if (score < best) {
        boundaries[i] = cut;
        best = score;
      }
    }
  }
  return boundaries.slice(1).map((end, i) => encodeLine(boundaries[i], end));
}

export function composeCinematicLines(
  logical: string,
  width: (bytes: Buffer) => number,
  cue?: string
) {
  const { fits, wraps } = (cue && observedBounds.get(cue.toLowerCase())) || centered;
  const full = encodeVisual(logical);
  if (width(full) <= fits) return { bytes: full, lines: [full] };
  const parts = fitLines(logical, width, fits, (line) => keepLineTogether(encodeVisual(line)));
  const space = Buffer.of(ordinarySpace);
  const paddingWidth = width(Buffer.of(protectedSpace));
  if (paddingWidth <= 0) throw new Error("The cinematic font lacks a measurable nonbreaking space");
  const lines = parts.map((line, index) => {
    const next = parts[index + 1];
    if (!next) return line;
    const pairWidth = width(line) + width(space) + width(next);
    if (pairWidth >= wraps) return line;
    const padding = Math.ceil((wraps - pairWidth) / paddingWidth);
    if (width(line) + padding * paddingWidth > fits) {
      throw new Error("Cannot guarantee a line boundary within the measured wrap interval");
    }
    const left = Math.floor(padding / 2);
    return Buffer.concat([
      Buffer.alloc(left, protectedSpace),
      line,
      Buffer.alloc(padding - left, protectedSpace),
    ]);
  });
  return { bytes: Buffer.concat(lines.flatMap((line, i) => (i ? [space, line] : [line]))), lines };
}

// Gameplay honors LF. The 735-unit cap fits within the warning-sign box observed in Steam.
export function composeGameplayLines(
  logical: string,
  width: (bytes: Buffer) => number,
  fits = 735
): Buffer {
  const full = encodeVisual(logical);
  if (width(full) <= fits) return full;
  const lines = fitLines(logical, width, fits, encodeVisual);
  return Buffer.concat(lines.flatMap((line, i) => (i ? [Buffer.of(10), line] : [line])));
}
