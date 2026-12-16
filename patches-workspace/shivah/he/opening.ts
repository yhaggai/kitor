import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

export const opening = [
  {
    id: 482,
    english: 'A goy came up to Rabbi Moishe to ask, "Why do rabbis always answer with a question?"',
    hebrew: ["גּוֹי אֶחָד בָּא אֶל רַבִּי מֹשֶׁה וְשָׁאַל אוֹתוֹ:", "״לָמָּה רַבָּנִים תָּמִיד עוֹנִים בִּשְׁאֵלָה?״"],
  },
  {
    id: 483,
    english: 'To which Rabbi Moishe replied, "Why not?"',
    hebrew: ["עָנָה לוֹ רַבִּי מֹשֶׁה: ״לָמָּה לֹא?״"],
  },
];

// Room 16 fades two fixed-size, two-colour sprites. Preserve the original
// palette (transparent, white), dimensions, object positions and timings.
export function localizeOpening(archive: Buffer, font: Buffer, fit = false) {
  if (!GlobalFonts.register(font, "ShivahQuote")) throw Error("Cannot load quote font");
  const index = 2489,
    sprites = 7002986;
  const count = archive.readUInt32LE(index + 20);
  const width = 307,
    height = 35;
  const ranges = [];
  for (const { id, hebrew } of opening) {
    const header = sprites + Number(archive.readBigUInt64LE(index + 24 + 4 * count + 8 * id));
    if (
      archive.subarray(header, header + 16).toString("hex") !== "02220100330123001ff8fffff9290000"
    )
      throw Error("Unexpected sprite " + id);
    const start = header + 16,
      end = start + width * height;
    const ctx = createCanvas(width, height).getContext("2d");
    ctx.font = "18px ShivahQuote";
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.lineWidth = 0.65;
    ctx.lineJoin = "round";
    for (const [i, pointed] of hebrew.entries()) {
      // At 1-bit depth the vowel dots merge with strokes or disappear.
      const line = "\u200f" + pointed.replace(/\p{Mark}/gu, "") + "\u200f";
      const y = hebrew.length === 1 ? 24 : 15 + i * 17;
      ctx.font = "18px ShivahQuote";
      if (fit && ctx.measureText(line).width > width - 4) {
        const size = Math.floor((18 * (width - 8)) / ctx.measureText(line).width);
        ctx.font = `${size}px ShivahQuote`;
      }
      if (ctx.measureText(line).width > width - 4) throw Error("Quote too wide");
      ctx.strokeText(line, width / 2, y);
      ctx.fillText(line, width / 2, y);
    }
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < width * height; i++) archive[start + i] = data[i * 4 + 3] >= 100 ? 1 : 0;
    ranges.push({ start, end });
  }
  return ranges;
}
