import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

// Text-only sprites. Environment signs and business cards have separate art
// layers and need their own masks so that their artwork is preserved.
const labels = [
  [83, "השבעה"],
  [84, "משחק חדש"],
  [85, "משחק חדש"],
  [86, "טעינה"],
  [87, "טעינה"],
  [88, "יציאה"],
  [89, "יציאה"],
  [103, "בני בן ציון"],
  [104, "רחוב ג׳יין 100"],
  [105, "ברודוויי 1407"],
  [127, "לואר איסט סייד", "בני בן ציון"],
  [128, "גריניץ׳ וילג׳", "בית משפחת לאודר"],
  [129, "רובע האופנה", "שארמינג אופנה"],
  [130, "מארי היל", "הפאב של פאדי או׳הר"],
  [131, "אפר איסט סייד", "בית משפחת זליג"],
  [132, "אפר וסט סייד", "בית תקווה"],
  [185, "איתן ג׳"],
  [187, "ג׳ו דמרקו"],
  [188, "שארמינג"],
  [189, "פגישת ג׳ו"],
  [195, "ג׳ו יהודי?"],
  [390, "איתן ג׳"],
  [391, "גולדברג"],
  [393, "ג׳ו יהודי?"],
  [394, "ג׳ו דמרקו"],
  [395, "פגישת ג׳ו"],
  [401, "שארמינג"],
  [516, "גולדברג"],
  [553, "השבעה"],
  [594, "אפשרויות"],
  [595, "אפשרויות"],
  [1035, "השבעה"],
] satisfies [number, ...string[]][];

export function localizeTextSprites(archive: Buffer, font: Buffer) {
  if (!GlobalFonts.register(font, "ShivahSpriteText")) throw Error("Cannot load graphic text font");
  const count = archive.readUInt32LE(2509);
  return labels.map(([id, ...lines]) => {
    const header = 7002986 + Number(archive.readBigUInt64LE(2513 + 4 * count + 8 * id));
    const bpp = archive[header];
    const format = archive[header + 1];
    const colors = archive[header + 2] + 1;
    const width = archive.readUInt16LE(header + 4);
    const height = archive.readUInt16LE(header + 6);
    const tableEnd = header + 8 + (format ? colors * bpp : 0);
    const step = format ? 1 : bpp;
    const start = tableEnd + 4;
    const end = start + width * height * step;
    if (![0, 33, 34].includes(format) || archive.readUInt32LE(tableEnd) !== end - start) {
      throw Error(`Unexpected sprite layout for ${id}`);
    }
    const ctx = createCanvas(width, height).getContext("2d");
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    let size = Math.floor(height * (lines.length === 1 ? 0.75 : 0.48));
    while (size >= 6) {
      ctx.font = `${size}px ShivahSpriteText`;
      if (lines.every((line) => ctx.measureText(line).width <= width - 8)) break;
      size--;
    }
    if (size < 6) throw Error(`Hebrew text does not fit sprite ${id}`);
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, (height * (i + 0.5)) / lines.length);
    });
    const mask = ctx.getImageData(0, 0, width, height).data;
    const border = id >= 390 && id <= 401 ? 2 : 0;
    const counts = new Map<number, number>();
    const value = (i: number) =>
      step === 1 ? archive[start + i] : archive.readUInt32LE(start + i * step);
    for (let y = border; y < height - border; y++)
      for (let x = border; x < width - border; x++) {
        const color = value(y * width + x);
        counts.set(color, (counts.get(color) ?? 0) + 1);
      }
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const background = ranked[0][0];
    // Preserve the original two-colour sign indices. For multi-colour sprites,
    // choose the hue farthest in brightness from the dominant background.
    function brightness(pixel: number) {
      const offset = header + 8 + pixel * bpp;
      const rgba = format
        ? bpp === 2
          ? archive.readUInt16LE(offset)
          : archive.readUInt32LE(offset)
        : pixel;
      if (bpp === 2) return 8 * ((rgba >> 11) + (rgba & 31)) + 4 * ((rgba >> 5) & 63);
      return (rgba & 255) + ((rgba >>> 8) & 255) + ((rgba >>> 16) & 255);
    }
    const foreground = ranked
      .slice(1)
      .filter(([pixel, frequency]) => {
        if (frequency <= 2) return false;
        if (id !== 1035) return true;
        const color = archive.readUInt32LE(header + 8 + pixel * bpp);
        const red = (color >>> 16) & 255;
        const green = (color >>> 8) & 255;
        const blue = color & 255;
        return Math.min(red, green, blue) >= 160;
      })
      .sort(([a], [b]) =>
        id === 1035
          ? brightness(b) - brightness(a)
          : Math.abs(brightness(b) - brightness(background)) -
            Math.abs(brightness(a) - brightness(background))
      )[0]?.[0];
    if (foreground === undefined) throw Error(`Missing text colour in sprite ${id}`);
    for (let y = border; y < height - border; y++)
      for (let x = border; x < width - border; x++) {
        const i = y * width + x;
        const pixel = mask[4 * i + 3] > 120 ? foreground : background;
        if (step === 1) archive[start + i] = pixel;
        else archive.writeUInt32LE(pixel, start + i * step);
      }
    return { start, end };
  });
}
