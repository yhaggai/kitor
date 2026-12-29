import { globSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

const dir =
  homedir() +
  "/Library/Application Support/Steam/steamapps/common/Frog_Detective_1/The_Haunted_Island.app/Contents/Resources/Data/StreamingAssets/aa/StandaloneOSX/";

import { readBundle } from "unity-asset-reader";

function distance(mask: Uint8ClampedArray, width: number, height: number, inside: boolean) {
  const horizontal = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    let left = pad + 1;
    let right = pad + 1;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      left = mask[4 * i + 3] > 127 === inside ? 0 : Math.min(pad + 1, left + 1);
      horizontal[i] = left;
    }
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      right = Math.min(horizontal[i], right + 1);
      horizontal[i] = right * right;
    }
  }
  const result = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let best = (pad + 1) ** 2;
      for (let row = Math.max(y - pad, 0); row <= Math.min(y + pad, height - 1); row++) {
        best = Math.min(best, horizontal[row * width + x] + (row - y) ** 2);
      }
      result[y * width + x] = Math.sqrt(best);
    }
  return result;
}

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { rewriteBundle } from "./unity.ts";

const pad = 20,
  n = 1024,
  file = globSync("c183fa*.bundle", { cwd: dir })[0];
const source = readFileSync(dir + file);
assert(GlobalFonts.registerFromPath("PlaypenSansHebrew.ttf", "Playpen"));
const canvas = createCanvas(n, n),
  c = canvas.getContext("2d");
c.drawImage(await loadImage("logo-mask.png"), 10, 2, 1010, 1010);
c.textAlign = "center";
c.direction = "rtl";
c.fillStyle = "#fff";
c.font = "600 104px Playpen";
c.fillText("צְפַרְדֵּעַ", 500, 291, 389);
c.font = "600 98px Playpen";
c.fillText("בַּלָּשׁ", 500, 760, 400);
const mask = c.getImageData(0, 0, n, n).data;
for (let i = 0; i < n * n; i++) mask[4 * i + 3] = mask[4 * i];
const outside = distance(mask, n, n, false),
  inside = distance(mask, n, n, true);
const alpha = Buffer.alloc(n * n);
for (let i = 0; i < n * n; i++) {
  const x = i % n,
    y = i >> 10;
  if (mask[4 * i] > 127) assert(x > 36 && x < 785 && y > 201 && y < 805, [x, y].join());
  alpha[(1023 - y) * n + x] = Math.max(
    0,
    Math.min(255, 128 + (127 * (outside[i] - inside[i])) / pad)
  );
}
const out = rewriteBundle(source, new Map(), alpha);
const decoded = readBundle(out).files[1].data;
assert.deepEqual(Buffer.from(decoded), alpha);
const proof = createCanvas(378, 305),
  ctx = proof.getContext("2d");
ctx.fillStyle = "#27454c";
ctx.fillRect(0, 0, 378, 305);
const px = c.createImageData(n, n);
for (let i = 0; i < n * n; i++)
  px.data.set([198, 220, 110, (decoded[(1023 - (i >> 10)) * n + (i % n)] - 115) * 10], 4 * i);
c.putImageData(px, 0, 0);
ctx.drawImage(canvas, 33, 198, 756, 610, 0, 0, 378, 305);
writeFileSync("title-he.png", proof.toBuffer("image/png"));
writeFileSync("stage/" + file, out);
