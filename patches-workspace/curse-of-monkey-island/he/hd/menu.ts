import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { lettering as smooth } from "./lettering";

const [game, rooms, output] = process.argv.slice(2);
const lettering = await readFile(join(rooms, "87.rgb"));
const opacity = smooth((i) => Math.max(0, Math.min(1, (70 - lettering[i * 3 + 1]) / 53)));
GlobalFonts.registerFromPath(
  "/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf",
  "MenuHebrew"
);
for (const mode of ["backgrounds", "widescreen"]) {
  const scale = mode === "backgrounds" ? 4 : 3;
  const offset = (2560 - 640 * scale) / 2;
  const name = "bg_0087.png";
  const data = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", join(game, "hd", mode, name), "-pix_fmt", "rgba", "-f", "rawvideo", "-"],
    { maxBuffer: 24_000_000 }
  );
  const original = Buffer.from(data);
  const stride = 2560 * 4;
  for (let x = 185 * scale; x < 565 * scale; x++) {
    const col = (offset + x) * 4;
    for (let y = 84 * scale; y < 313 * scale; y++) {
      if (y > 292 * scale && (x < 267 * scale || x > 460 * scale)) continue;
      const samples = [];
      for (let dy = -25; dy <= 25; dy += 2) samples.push((y + dy * scale) * stride + col);
      samples.sort((a, b) => original[a + 1] - original[b + 1]);
      const source = samples[19];
      const pos = y * stride + col;
      const edge = Math.min(
        1,
        (y / scale - 84) / 4,
        (313 - y / scale) / 4,
        (x / scale - 185) / 3,
        (565 - x / scale) / 3
      );
      const weight =
        edge * Math.min(1, Math.max(0, (original[source + 1] - original[pos + 1]) / 12));
      for (let c = 0; c < 3; c++) {
        data[pos + c] = Math.round(
          original[pos + c] * (1 - weight) + original[source + c] * weight
        );
      }
    }
  }
  for (let y = 87 * scale; y < 313 * scale; y++) {
    for (let x = 185 * scale; x < 545 * scale; x++) {
      const u = x / scale,
        v = y / scale;
      if ((v >= 135 && v < 157) || v >= 274) continue;
      const alpha = opacity(u, v);
      const pos = y * stride + (offset + x) * 4;
      for (let c = 0; c < 3; c++) data[pos + c] = Math.round(data[pos + c] * (1 - alpha));
    }
  }
  const canvas = createCanvas(2560, 480 * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#050805";
  ctx.font = `${16 * scale}px MenuHebrew`;
  ctx.textAlign = "center";
  for (const y of [149, 289]) {
    ctx.fillText("מתיימר להיות סיפור הרפתקאות נועז", offset + 365 * scale, y * scale);
  }
  ctx.fillText("(אבל עם יותר חידות)", offset + 365 * scale, 308 * scale);
  const ink = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = ink[i + 3] / 255;
    for (let c = 0; c < 3; c++)
      data[i + c] = Math.round(data[i + c] * (1 - alpha) + ink[i + c] * alpha);
  }
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      `2560x${480 * scale}`,
      "-i",
      "-",
      "-frames:v",
      "1",
      "-y",
      join(output, mode, name),
    ],
    { input: data }
  );
}
