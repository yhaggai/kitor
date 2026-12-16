import assert from "node:assert/strict";
import type { Font } from "opentype.js";
import { clusters } from "./rtl.ts";

// At 640x360, the 1786 rooftop line occupies about 226 pixels. The compiled
// font at 16 px with rounded advances predicts 228. Reserve the side portrait
// and frame and leave space for AGS differences in glyph hinting.
export const speechWidth = 340;
export function measureSpeech(font: Font, glyphs: Map<string, string>, size = 16) {
  const widths = new Map<string, number>();
  function measure(token: string): number {
    const known = widths.get(token);
    if (known !== undefined) return known;
    let n = 0;
    for (const ch of glyphs.get(token) ?? token) {
      const glyph = font.charToGlyph(ch);
      assert(glyph.index && glyph.advanceWidth !== undefined, token);
      n += Math.round((glyph.advanceWidth * size) / font.unitsPerEm);
    }
    widths.set(token, n);
    return n;
  }
  return (text: string) => clusters(text).reduce((sum, c) => sum + measure(c), 0);
}

// Select word boundaries in logical order. Replacing exactly one space per
// break preserves the text length, voice cue, existing breaks and padding.
export function wrapSpeech(
  text: string,
  measure: (s: string) => number,
  limit = speechWidth,
  names: readonly string[] = []
) {
  const cue = text.match(/^&\d+ /)?.[0];
  if (!cue) return text;
  return cue + wrapLogical(text.slice(cue.length), measure, limit, names);
}

export function wrapLogical(
  text: string,
  measure: (s: string) => number,
  limit: number,
  names: readonly string[] = []
) {
  function wrap(line: string) {
    if (measure(line) <= limit) return line;
    const words = line
      .replace(/<[^<>]+>/gu, (tag) => tag.replaceAll(" ", "\u00a0"))
      .split(" ")
      .map((w) => w.replaceAll("\u00a0", " "));
    // Match in plain Hebrew so attached prefixes and changes to the
    // initial dagesh do not hide a name. Keep the original glyph clusters.
    const protectedBreaks = new Set<number>();
    const plain = words.map((word) => word.replace(/\p{M}/gu, ""));
    for (const name of names) {
      const parts = name.split(" ");
      for (let i = 0; i + parts.length <= words.length; i++) {
        if (!plain[i].endsWith(parts[0])) continue;
        const last = i + parts.length - 1;
        if (!plain[last].startsWith(parts.at(-1)!)) continue;
        if (!parts.slice(1, -1).every((part, k) => plain[i + k + 1] === part)) continue;
        if (measure(words.slice(i, last + 1).join(" ")) > limit) continue;
        for (let j = i; j < last; j++) protectedBreaks.add(j);
      }
    }
    const widths = words.map(measure);
    const space = measure(" ");
    const cost = Array(words.length + 1).fill(Infinity);
    const end: number[] = [];
    cost[words.length] = 0;
    for (let i = words.length - 1; i >= 0; i--) {
      let width = 0;
      for (let j = i; j < words.length; j++) {
        width += widths[j] + (j === i ? 0 : space);
        if (width > limit) break;
        const last = j === words.length - 1;
        if (
          !last &&
          (protectedBreaks.has(j) || !words[j] || !words[j + 1] || /^[.,!?;:-]$/.test(words[j + 1]))
        )
          continue;
        const penalty =
          last || /[.!?]["']?$/.test(words[j]) ? 0 : /[,;:]$/.test(words[j]) ? 0.02 : 0.06;
        const score = cost[j + 1] + 1 + ((limit - width) / limit) ** 2 + penalty;
        if (score <= cost[i]) {
          cost[i] = score;
          end[i] = j + 1;
        }
      }
    }
    assert(Number.isFinite(cost[0]), "Unbreakable speech: " + line);
    const lines = [];
    for (let i = 0; i < words.length; i = end[i]) lines.push(words.slice(i, end[i]).join(" "));
    return lines.join("[");
  }
  return text.split("[").map(wrap).join("[");
}
