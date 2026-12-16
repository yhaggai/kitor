import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { readCatalog } from "./catalog.ts";

if (!GlobalFonts.registerFromPath("fonts/NotoSansHebrew.ttf", "TruberHebrew")) throw Error("font");
const ctx = createCanvas(220, 220).getContext("2d");
ctx.font = "700 108px TruberHebrew";
ctx.fillStyle = "white";
export function glyph(s: string) {
  ctx.clearRect(0, 0, 220, 220);
  ctx.fillText(s, 50, 145);
  const pixels = ctx.getImageData(0, 0, 220, 220).data;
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
