import sharp from "sharp";

export const face = {
  font: "Arial Bold 32",
  fontfile: "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
};
export const escapeText = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export async function lettering(value: string, color: string, maxWidth?: number, size = 32) {
  const text = '<span foreground="' + color + '">' + escapeText(value) + "</span>";
  const render = (width?: number) =>
    sharp({
      text: {
        text,
        rgba: true,
        ...face,
        font: "Arial Bold " + size,
        ...(width
          ? { width, align: "centre" as const, wrap: "word-char" as const, spacing: 4 }
          : {}),
      },
    });
  let chosen = maxWidth;
  if (maxWidth) {
    const measured = await render(maxWidth).metadata();
    if (measured.height > size * 1.5) {
      let lo = Math.floor(maxWidth * 0.5),
        hi = maxWidth;
      while (hi - lo > 10) {
        const mid = Math.floor((lo + hi) / 2);
        if ((await render(mid).metadata()).height <= measured.height + 5) hi = mid;
        else lo = mid;
      }
      chosen = hi;
    }
  }
  const source = await render(chosen)
    .extend({ top: 4, left: 4, right: 4, bottom: 4, background: "#00000000" })
    .png()
    .toBuffer();
  const { data, info } = await sharp(source)
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const outline = Buffer.alloc(width * height * 4);
  for (let i = 0; i < data.length; i++) {
    if (!data[i]) continue;
    for (let y = -2; y <= 3; y++)
      for (let x = -2; x <= 2; x++) {
        if (x * x + Math.min(y * y, (y - 1) ** 2) > 5) continue;
        const k = 4 * (i + y * width + x) + 3;
        outline[k] = Math.max(outline[k]!, data[i]!);
      }
  }
  return sharp(outline, { raw: { width, height, channels: 4 } })
    .composite([{ input: source }])
    .png()
    .toBuffer();
}
