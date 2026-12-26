import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { createCanvas, GlobalFonts, Path2D } from "@napi-rs/canvas";

const [game, out] = process.argv.slice(2);
const video = join(game, "hd/videos/OPENING.mp4");
function frame(input: string, options: string[]) {
  return execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      input,
      ...options,
      "-frames:v",
      "1",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-",
    ],
    { maxBuffer: 24_000_000 }
  );
}
const plate = frame(video, ["-ss", "133"]);
const canvas = createCanvas(2880, 2160);
const ctx = canvas.getContext("2d");
const pixels = ctx.createImageData(canvas.width, canvas.height);
for (let i = 0; i < plate.length / 3; i++) {
  pixels.data.set(plate.subarray(i * 3, i * 3 + 3), i * 4);
  pixels.data[i * 4 + 3] = 255;
}
ctx.putImageData(pixels, 0, 0);
ctx.scale(4.5, 4.5);
ctx.translate(0, 120);
// The original HD video supplies the moving flames. Only cover the ink
// band, leaving the flame tips and edges visible throughout the shot.
const fire = frame(video, ["-ss", "138.333333"]);
const strip = ctx.createImageData(2880, 330);
for (let y = 0; y < 330; y++) {
  for (let x = 576; x < 2304; x++) {
    const i = ((y + 500) * 2880 + x) * 3;
    const pos = (y * 2880 + x) * 4;
    const replace = y >= 195 && y < 318 && x > 810 && x < 2050;
    const source = (690 * 2880 + 1050 + Math.floor((x - 810) * 0.45)) * 3;
    const blend = replace
      ? Math.min(1, (y - 195) / 5, (318 - y) / 5, (x - 810) / 45, (2050 - x) / 45)
      : 0;
    for (let c = 0; c < 3; c++) {
      const color = [235, 184, 37][c] + (fire[source + c] - [225, 173, 32][c]) * 0.18;
      strip.data[pos + c] = Math.round(fire[i + c] * (1 - blend) + color * blend);
    }
    strip.data[pos + 3] = 255;
  }
}
ctx.putImageData(strip, 0, 500);
GlobalFonts.registerFromPath(
  "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
  "TitleHebrew"
);
ctx.font = "36px TitleHebrew";
ctx.fillStyle = "#130d07";
ctx.textAlign = "center";
ctx.fillText("הקללה של", 319, 60);
const letters = [
  "M98 81 H165 L157 91 V182 L166 193 L104 207 V91 Z M120 94 V187 L141 182 V94 Z",
  "M169 81 H202 L194 90 V126 L177 115 V90 Z",
  "M205 81 H267 L260 91 V177 L267 184 L192 190 V171 L200 176 L244 171 V97 H221 V130 L205 115 Z",
  "M267 81 H299 L291 91 V172 L302 179 Q289 186 284 199 Q280 187 266 181 L275 174 V91 Z",
  "M301 81 H364 L355 95 L333 170 H315 L338 97 H306 Z M301 106 H317 V193 L329 202 Q315 210 309 223 Q303 211 291 204 L301 194 Z",
  "M365 81 H429 L422 91 V172 L433 181 Q418 186 413 201 Q407 187 395 181 L405 174 V96 H372 L365 104 Z M370 111 H387 V166 L397 174 Q383 180 379 193 Q375 181 361 174 L370 167 Z",
  "M438 81 H471 L462 90 V128 L444 116 V90 Z",
  "M474 81 H501 L516 125 L530 90 L522 81 H549 L525 143 L554 213 L527 206 L509 157 L499 188 L510 196 Q496 204 490 218 Q486 205 472 197 L481 188 L499 140 Z",
];
const paint = ctx.createLinearGradient(0, 80, 0, 219);
paint.addColorStop(0, "#d52a14");
paint.addColorStop(0.45, "#df5a18");
paint.addColorStop(1, "#ffbe31");
for (const [index, path] of letters.entries()) {
  ctx.save();
  ctx.translate(index < 6 ? -5 : 8, 0);
  const letter = new Path2D(path);
  ctx.save();
  ctx.translate(8, 9);
  ctx.fillStyle = "#090805";
  ctx.strokeStyle = "#090805";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.stroke(letter);
  ctx.fill(letter, "evenodd");
  ctx.restore();
  ctx.fillStyle = paint;
  ctx.strokeStyle = "#120c07";
  ctx.lineWidth = 1.5;
  ctx.stroke(letter);
  ctx.fill(letter, "evenodd");
  ctx.restore();
}

import { writeFile } from "node:fs/promises";

await writeFile(join(out, "title.png"), canvas.toBuffer("image/png"));

// The two enclosing keyframes in the 2.5.5-alpha video are 1537 and 1722.
// Re-encode only this interval and remux the untouched English audio.
const run = (...args: string[]) => execFileSync("ffmpeg", ["-v", "error", ...args], { cwd: out });
run("-i", video, "-frames:v", "1537", "-an", "-c:v", "copy", "prefix.mp4");
run(
  "-ss",
  "128.083333",
  "-i",
  video,
  "-i",
  "title.png",
  "-filter_complex",
  "[0:v]split=2[base][fire];[fire]crop=1728:196:576:500[burn];[base][1:v]overlay=enable='gte(n,67)'[card];[card][burn]overlay=576:500:enable='gte(n,67)'",
  "-frames:v",
  "185",
  "-an",
  "-c:v",
  "libx264",
  "-profile:v",
  "main",
  "-level",
  "5.1",
  "-crf",
  "16",
  "-preset",
  "fast",
  "-video_track_timescale",
  "12288",
  "mid.mp4"
);
run("-ss", "143.5", "-i", video, "-an", "-c:v", "copy", "end.mp4");
await writeFile(join(out, "list.txt"), "file prefix.mp4\nfile mid.mp4\nfile end.mp4\n");
run(
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  "list.txt",
  "-i",
  video,
  "-map",
  "0:v",
  "-map",
  "1:a",
  "-c",
  "copy",
  "-video_track_timescale",
  "12288",
  "OPENING.mp4"
);
