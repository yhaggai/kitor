import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

type Region = { x: number; y: number; w: number; h: number; text: string; color: string };

// Coordinates address the original pixels. Portraits, borders, and the email
// addresses that players can type into the game are outside every region.
const regions: Record<number, Region[]> = {
  78: [
    { x: 43, y: 29, w: 89, h: 18, text: "הרב ראסל סטון\nבני בן ציון", color: "#201a17" },
    { x: 67, y: 53, w: 64, h: 22, text: "רחוב אסקס 190\nניו יורק", color: "#201a17" },
  ],
  114: [{ x: 42, y: 8, w: 207, h: 37, text: "האי מנהטן", color: "#201912" }],
  184: [{ x: 30, y: 5, w: 198, h: 19, text: "שארמינג אופנה", color: "#342412" }],
  580: [
    { x: 46, y: 28, w: 83, h: 20, text: "הרב עמוס זליג\nבית תקווה", color: "#fff8e7" },
    { x: 49, y: 60, w: 86, h: 19, text: "רחוב 82 מערב 521\nניו יורק", color: "#fff8e7" },
  ],
  598: [{ x: 35, y: 21, w: 56, h: 16, text: "פאדי'ס", color: "#97845a" }],
};

type Color = [number, number, number];

export function localizeArtworkText(archive: Buffer, font: Buffer) {
  if (!GlobalFonts.register(font, "ShivahArtworkText"))
    throw Error("Cannot load artwork lettering");
  const index = 2513;
  const count = archive.readUInt32LE(index - 4);
  return Object.entries(regions).map(([id, edits]) => {
    const header = 7002986 + Number(archive.readBigUInt64LE(index + count * 4 + Number(id) * 8));
    const width = archive.readUInt16LE(header + 4);
    const height = archive.readUInt16LE(header + 6);
    const format = archive[header + 1];
    const colors = archive[header + 2] + 1;
    const stride = format === 33 ? 1 : 4;
    const sizeOffset = header + 8 + (format === 33 ? colors * 4 : 0);
    const start = sizeOffset + 4;
    const end = start + width * height * stride;
    if (
      archive[header] !== 4 ||
      ![0, 33].includes(format) ||
      archive.readUInt32LE(sizeOffset) !== end - start
    )
      throw Error(`Unsupported artwork sprite ${id}`);
    const palette: Color[] = Array.from({ length: colors }, (_, i) => [
      archive[header + 10 + i * 4],
      archive[header + 9 + i * 4],
      archive[header + 8 + i * 4],
    ]);
    function read(x: number, y: number): Color {
      const p = start + (y * width + x) * stride;
      return stride === 1 ? palette[archive[p]] : [archive[p + 2], archive[p + 1], archive[p]];
    }
    for (const { x, y, w, h, text, color } of edits) {
      if (x + w > width || y + h >= height) throw Error(`Artwork text outside sprite ${id}`);
      const ctx = createCanvas(w, h).getContext("2d");
      const lines = text.split("\n");
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      let px = Math.floor(h / lines.length);
      do {
        ctx.font = `${px--}px ShivahArtworkText`;
      } while (px >= 6 && lines.some((line) => ctx.measureText(line).width > w - 2));
      if (lines.some((line) => ctx.measureText(line).width > w - 2))
        throw Error(`Artwork label too wide for sprite ${id}`);
      lines.forEach((line, row) => {
        ctx.fillText(line, w / 2, (h * (row + 0.5)) / lines.length);
      });
      const ink = ctx.getImageData(0, 0, w, h).data;
      for (let row = 0; row < h; row++) {
        const left = read(x - 1, y + row);
        const right = read(Math.min(width - 1, x + w), y + row);
        for (let col = 0; col < w; col++) {
          const i = (row * w + col) * 4;
          const mix = ink[i + 3] / 255;
          const t = col / w;
          const rgb = left.map((component, channel) =>
            Math.round(
              (component * (1 - t) + right[channel] * t) * (1 - mix) + ink[i + channel] * mix
            )
          );
          const p = start + ((y + row) * width + x + col) * stride;
          if (stride === 4) {
            archive[p] = rgb[2];
            archive[p + 1] = rgb[1];
            archive[p + 2] = rgb[0];
          } else {
            let nearest = 0;
            let distance = Infinity;
            for (const [n, candidate] of palette.entries()) {
              const error = candidate.reduce((sum, c, channel) => sum + (c - rgb[channel]) ** 2, 0);
              if (error < distance) {
                nearest = n;
                distance = error;
              }
            }
            archive[p] = nearest;
          }
        }
      }
    }
    return { start, end };
  });
}
