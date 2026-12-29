import { globSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { load } from "unity-asset-reader";

const dir =
  homedir() +
  "/Library/Application Support/Steam/steamapps/common/Frog_Detective_1/The_Haunted_Island.app/Contents/Resources/Data/StreamingAssets/aa/StandaloneOSX/";

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { decodeTexture2D, encodePng, initTexture } from "unity-asset-reader-texture";
import { rewriteBundle, serialize } from "./unity.ts";

const file = globSync("803561*.bundle", { cwd: dir })[0];
const raw = readFileSync(dir + file);
const find = (b: Buffer) => [...load(b).assets()].find((a) => a.type === "Texture2D")!;
const asset = find(raw),
  t = asset.reader.readTypeTree();
console.log(t.m_StreamData, t.m_MipCount, t.m_CompleteImageSize);
assert.equal(t.m_Name, "toothpaste texture");
assert(GlobalFonts.registerFromPath("PlaypenSansHebrew.ttf", "Playpen"));
const canvas = createCanvas(1024, 512),
  c = canvas.getContext("2d");
c.drawImage(await loadImage("wrapper-base.png"), 0, 0, 1024, 512);
c.scale(2, 2);
c.translate(169, 125);
c.rotate(-0.105);
c.textAlign = "center";
c.direction = "rtl";
function line(s: string, y: number, size: number, title = false) {
  c.font = (title ? "600 " : "500 ") + size + "px Playpen";
  if (title) {
    c.strokeStyle = "white";
    c.lineWidth = 3.5;
    c.lineJoin = "round";
    c.strokeText(s, 0, y, 313);
  }
  c.fillStyle = title ? "#d53416" : "white";
  c.fillText(s, 0, y, 313);
}
line("דּוֹקְטוֹר", -68, 55, true);
line("חִיּוּכִי", -2, 61, true);
line("100 בְּ־1 לְהַלְבָּנַת שִׁנַּיִם", 49, 28);
line("מִשְׁחַת שִׁנַּיִם מְרַעֲנֶנֶת", 90, 29);
const levels: Buffer[] = [];
for (let i = 0; i < 10; i++) {
  const w = 512 >> i,
    h = Math.max(1, 256 >> i);
  const ctx = createCanvas(w, h).getContext("2d");
  ctx.drawImage(canvas, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  for (let j = h - 1; j >= 0; j--)
    levels.push(Buffer.from(rgba.subarray(j * w * 4, (j + 1) * w * 4)));
}
const data = Buffer.concat(levels);
t.m_TextureFormat = 4;
t.m_CompleteImageSize = data.length;
(t.m_StreamData as { size: number }).size = data.length;
const out = rewriteBundle(raw, new Map([[asset.pathId, serialize(asset.reader, t)]]), data);
const rebuilt = find(out);
assert.deepEqual(rebuilt.reader.readTypeTree(), t);
await initTexture();
const image = await decodeTexture2D(rebuilt.reader.read());
assert.equal(image.width, 512);
writeFileSync("wrapper-he.png", encodePng(image));
writeFileSync("stage/" + file, out);
