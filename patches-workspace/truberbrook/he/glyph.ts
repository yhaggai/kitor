import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { readCatalog } from "./catalog.ts";

if (!GlobalFonts.registerFromPath("fonts/NotoSansHebrew.ttf", "TruberHebrew")) throw Error("font");
const ctx = createCanvas(220, 220).getContext("2d");
ctx.font = "700 108px TruberHebrew";
ctx.fillStyle = "white";
const hebrewMarks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu;
export function withoutNiqqud(text: string) {
  return text.normalize("NFD").replace(hebrewMarks, "").normalize("NFC");
}

export function glyph(s: string) {
  ctx.clearRect(0, 0, 220, 220);
  ctx.fillText(s, 50, 145);
  const pixels = ctx.getImageData(0, 0, 220, 220).data;
  const base = withoutNiqqud(s);
  if (base !== s && base) {
    ctx.clearRect(0, 0, 220, 220);
    ctx.fillText(base, 50, 145);
    const unpointed = ctx.getImageData(0, 0, 220, 220).data;
    const pointed = pixels.slice();
    // Give the small marks enough weight to survive subtitle downsampling.
    for (let y = 2; y < 218; y++) {
      for (let x = 2; x < 218; x++) {
        const alpha = (y * 220 + x) * 4 + 3;
        if (pointed[alpha]! < 128 || unpointed[alpha]! > 0) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy > 4) continue;
            const target = alpha + (dy * 220 + dx) * 4;
            pixels[target] = Math.max(pixels[target]!, pointed[alpha]!);
          }
        }
      }
    }
  }
  let x = 220,
    y = 220,
    r = 0,
    b = 0;
  for (let i = 3; i < pixels.length; i += 4)
    if (pixels[i]! > 0) {
      const u = (i >> 2) % 220,
        v = Math.floor(i / 880);
      x = Math.min(x, u);
      y = Math.min(y, v);
      r = Math.max(r, u);
      b = Math.max(b, v);
    }
  if (x > r) throw Error(s);
  return {
    x,
    y,
    w: r - x + 1,
    h: b - y + 1,
    left: x - 50,
    top: 145 - y,
    advance: ctx.measureText(s).width,
    pixels,
  };
}
export const split = (s: string) =>
  Array.from(new Intl.Segmenter("he").segment(s.normalize("NFC")), (e) => e.segment);
const texts = Array.from(readCatalog().values(), (row) => row.hebrew);
export const clusters = [
  ...new Set([
    ...Array.from("אבגדהוזחטיךכלםמןנסעףפץצקרשת"),
    ...["עִבְרִית", ...texts].flatMap(split).filter((s) => /[א-ת׳״־]/.test(s)),
  ]),
].sort();
if (clusters.length > 0x1900) throw Error("Private-use range exhausted");
