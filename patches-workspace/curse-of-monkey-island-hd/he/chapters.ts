import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage, Path2D } from "@napi-rs/canvas";

// AdventureBrew's Hebrew chapter cards, in story order.
const chapters = [
  {
    room: 4,
    numeral: "I",
    lines: ["סופו של", "שודד הים", "הזומבי לה צ׳אק"],
    top: 140,
    bottom: 307,
  },
  { room: 5, numeral: "II", lines: ["הקללה הולכת ומחמירה"], top: 158, bottom: 308 },
  { room: 6, numeral: "III", lines: ["שוכב", "בלב ים"], top: 143, bottom: 309 },
  {
    room: 7,
    numeral: "IV",
    lines: ["המוזג, הגנבים,", "דודה שלו", "והמאהב שלה"],
    top: 144,
    bottom: 314,
  },
  { room: 8, numeral: "V", lines: ["נשיקת קוף", "העכביש"], top: 148, bottom: 301 },
  { room: 88, numeral: "VI", lines: ["ברנשצבע מכסח", "פעם נוספת"], top: 143, bottom: 306 },
];
const [game, , output] = process.argv.slice(2);
const font = join(import.meta.dirname, "fonts/DavidLibre-Bold.ttf");
if (!GlobalFonts.registerFromPath(font, "ChapterHebrew")) throw new Error("Missing chapter font");
for (const mode of ["backgrounds", "widescreen"]) {
  const scale = mode === "backgrounds" ? 4 : 3;
  const left = (2560 - 640 * scale) / 2;
  await mkdir(join(output, mode), { recursive: true });
  for (const chapter of chapters) {
    const name = `bg_${String(chapter.room).padStart(4, "0")}.png`;
    const source = await loadImage(join(game, "hd", mode, name));
    if (source.width !== 2560 || source.height !== 480 * scale) throw new Error(name);
    const canvas = createCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, 0, 0);
    // Clear only the original English inscription. Use the clean parchment
    // from the same HD painting, feathered into the surrounding texture.
    const patch = createCanvas(source.width, source.height);
    const clean = patch.getContext("2d");
    const top = chapter.room === 5 ? 158 : 144;
    const bottom = chapter.room === 8 ? 319 : 326;
    const profiles: Record<number, number[][]> = {
      4: [
        [280, 330],
        [286, 320],
        [305, 312],
        [324, 309],
        [341, 311],
        [350, 321],
        [355, 330],
      ],
      5: [
        [290, 330],
        [310, 318],
        [326, 313],
        [338, 312],
        [352, 319],
        [356, 330],
      ],
      6: [
        [256, 330],
        [266, 323],
        [283, 321],
        [297, 319],
        [310, 321],
        [322, 330],
      ],
      7: [
        [280, 330],
        [294, 322],
        [305, 316],
        [322, 314],
        [334, 315],
        [337, 330],
      ],
      8: [
        [276, 330],
        [282, 314],
        [303, 305],
        [320, 309],
        [340, 318],
        [352, 330],
      ],
      88: [
        [275, 330],
        [284, 320],
        [308, 302],
        [325, 295],
        [337, 294],
        [354, 302],
        [358, 316],
        [360, 330],
      ],
    };
    const profile = profiles[chapter.room];
    const silhouette = (u: number) => {
      for (let i = 1; i < profile.length; i++) {
        const [a, y1] = profile[i - 1],
          [b, y2] = profile[i];
        if (u >= a && u <= b) return y1 + ((u - a) * (y2 - y1)) / (b - a);
      }
      return 330;
    };
    const start = chapter.room === 7 ? 131 : 140;
    const end = chapter.room === 5 ? 518 : 510;
    const x = left + start * scale;
    const y = top * scale;
    const w = (end - start) * scale;
    const h = (bottom - top) * scale;
    clean.drawImage(source, left + 142 * scale, 177 * scale, 22 * scale, 37 * scale, x, y, w, h);
    const tone = clean.createRadialGradient(
      left + 330 * scale,
      224 * scale,
      10 * scale,
      left + 330 * scale,
      224 * scale,
      225 * scale
    );
    tone.addColorStop(0, "rgba(255,216,100,0.72)");
    tone.addColorStop(1, "rgba(255,188,63,0.28)");
    clean.fillStyle = tone;
    clean.fillRect(x, y, w, h);
    const fill = clean.getImageData(x, y, w, h);
    const original = ctx.getImageData(x, y, w, h);
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const u = start + col / scale,
          v = top + row / scale;
        const i = (row * w + col) * 4;
        const edge = Math.min(
          1,
          col / (15 * scale),
          (w - col) / (15 * scale),
          row / (7 * scale),
          (h - row) / (7 * scale)
        );
        const portrait = v > silhouette(u);
        const alpha = portrait ? 0 : original.data[i] < 175 ? 1 : edge;
        for (let c = 0; c < 3; c++) {
          original.data[i + c] = Math.round(
            original.data[i + c] * (1 - alpha) + fill.data[i + c] * alpha
          );
        }
      }
    }
    ctx.putImageData(original, x, y);
    // Remove the narrow ascender that extends above the original heading.
    for (let row = (top - 21) * scale; row < y; row++) {
      const segment = ctx.getImageData(left + 190 * scale, row, 55 * scale, 1);
      for (let i = 0; i < segment.data.length; i += 4) {
        if (segment.data[i] > 110) continue;
        const sample = Math.max(0, i - 6 * scale * 4);
        segment.data.set(segment.data.subarray(sample, sample + 3), i);
      }
      ctx.putImageData(segment, left + 190 * scale, row);
    }
    ctx.translate(left, 0);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#241006";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const header = chapter.top + 26;
    const word = 106;
    const number = chapter.numeral.length * 20;
    const gap = 22;
    ctx.save();
    ctx.translate(320 + (number + gap) / 2 - 53, header - 24);
    const heading = new Path2D(
      "M0 10 L7 5 Q19 7 31 6 Q44 7 44 18 Q44 29 33 37 Q40 28 36 15 Q35 11 29 12 L10 12 L3 14 Z M12 15 L18 11 L18 35 Q17 49 7 54 L12 43 L11 27 L6 26 L11 21 Z M48 1 L59 -4 L57 9 L76 10 L73 15 L70 15 Q70 34 50 38 Q62 33 63 16 L48 15 L45 12 L49 9 Z M78 12 L83 7 L99 8 Q112 8 108 26 Q107 33 101 38 Q104 28 101 15 L92 14 L92 34 L86 29 L85 23 L81 22 L86 17 L86 13 Z"
    );
    ctx.fill(heading);
    ctx.fill(new Path2D("M100 -10 Q94 -4 97 13 Q101 39 90 45 Q96 36 94 14 Q92 -4 100 -10"));
    ctx.fillStyle = "#f6c353";
    ctx.fill(
      new Path2D(
        "M12 23 L15 19 L13 25 Z M51 9 L54 4 L52 10 Z M64 24 L69 20 L65 26 Z M86 22 L90 19 L87 25 Z"
      )
    );
    ctx.restore();
    const roman = {
      I: new Path2D("M0 0 Q11 4 23 0 L20 4 L16 5 L16 38 L23 42 Q11 40 0 43 L3 39 L7 37 L7 6 Z"),
      V: new Path2D(
        "M0 0 Q9 3 20 0 L16 5 L24 31 L33 5 L28 0 Q36 3 43 0 L37 6 L23 43 L18 40 L5 5 Z"
      ),
    };
    const span = chapter.numeral.length * 22 + (chapter.numeral.includes("V") ? 19 : 0);
    ctx.save();
    ctx.translate(320 - (word + gap + span) / 2, header - 21);
    for (const char of chapter.numeral) {
      ctx.fill(roman[char as "I" | "V"]);
      ctx.save();
      ctx.fillStyle = "#f6c353";
      ctx.fill(
        new Path2D(
          char === "I" ? "M7 14 L11 10 L7 17 M16 29 L13 32 L16 27" : "M10 16 L14 13 L11 19"
        )
      );
      ctx.restore();
      ctx.translate(char === "I" ? 22 : 41, 0);
    }
    ctx.restore();
    if (chapter.room === 5) {
      ctx.save();
      ctx.translate(320, header + 32);
      ctx.fillStyle = "#241006";
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.scale(sign, 1);
        ctx.fill(
          new Path2D(
            "M0 0 C18 -15 26 13 46 1 Q56 -9 65 -4 Q74 0 70 6 Q65 9 65 4 Q67 0 69 2 Q65 -5 58 0 Q55 10 48 4 C28 19 15 -9 0 1 Z M12 -2 Q18 -10 27 -4 Q38 -8 44 -1 Q36 8 29 0 Q24 -6 18 -1 Q22 2 25 0 Q23 6 12 -2 M47 1 Q53 -5 56 -10 Q59 -9 55 -6 L52 -2 Z"
          )
        );
        ctx.restore();
      }
      ctx.fill(new Path2D("M-15 6 Q0 -10 15 6 Q7 2 0 6 Q-6 3 -15 6"));
      ctx.restore();
    }
    const lineHeight = 30;
    const center = (chapter.top + 61 + chapter.bottom) / 2;
    ctx.font = "bold 32px ChapterHebrew";
    for (const [i, line] of chapter.lines.entries()) {
      const y = center + (i - (chapter.lines.length - 1) / 2) * lineHeight;
      ctx.fillText(line + "\u200f", 320, y, 355);
    }
    await writeFile(join(output, mode, name), canvas.toBuffer("image/png"));
  }
}
