import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "csv-parse/sync";
import sharp from "sharp";
import { selective } from "./niqqud.ts";

async function checkRaster([png, width, height]: [string, number, number], color: number) {
  const image = sharp(Buffer.from(png, "base64"));
  const metadata = await image.metadata();
  assert.equal(metadata.format, "png");
  assert.equal(metadata.depth, "uchar");
  assert.equal(metadata.channels, 4);
  assert.equal(metadata.width, width);
  assert.equal(metadata.height, height);
  const pixels = await image.raw().toBuffer();
  let left = width;
  let right = -1;
  let ink = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = 4 * (width * y + x);
      if (!pixels[offset + 3]) continue;
      assert(x > 0 && x < width - 1 && y > 0 && y < height - 1, "transparent margin");
      left = Math.min(left, x);
      right = Math.max(right, x);
      if (pixels.readUInt32BE(offset) === color * 256 + 255) ink++;
    }
  }
  assert(ink > 0, "visible foreground in requested color");
  assert(Math.abs(left + right - width + 1) < 16, "centered horizontal bounds");
  return pixels;
}

test("AppKit font bridge draws catalog samples in both modes", {
  skip: process.platform !== "darwin",
}, async () => {
  const rows: string[][] = parse(readFileSync("translation-catalog.csv"), { from_line: 2 });
  function catalog(id: string) {
    const [, english, hebrew] = rows.find((row) => row[0] === id) ?? [];
    assert(english && hebrew);
    return selective(hebrew, english).replaceAll("<pa>", "").replaceAll("<br/>", "\n");
  }
  const samples = [
    { text: catalog("60185"), width: 770, color: 0xffcf40, size: 32 },
    { text: catalog("27031"), width: 770, color: 0xffffff, size: 24 },
    { text: "עברית עם ניקוד מסייע", width: 650, color: 0xffffff, size: 32 },
    { text: catalog("57664"), width: 420, color: 0xffffff, size: 32 },
    { text: catalog("39606"), width: 600, color: 0xffffff, size: 24 },
    {
      text: catalog("2") + " — " + catalog("3572") + " (42)?",
      width: 770,
      color: 0xffffff,
      size: 32,
    },
  ];
  const directory = mkdtempSync(join(tmpdir(), "deponia-font-"));
  try {
    const executable = join(directory, "font");
    execFileSync("clang", [
      "-fobjc-arc",
      "-fblocks",
      "font.test.m",
      "-framework",
      "Cocoa",
      "-o",
      executable,
    ]);
    const input = samples.flatMap((sample) => [0, 1].map((plain) => ({ ...sample, plain })));
    const output: [string, number, number][] = JSON.parse(
      execFileSync(executable, { input: JSON.stringify(input), encoding: "utf8" })
    );
    assert.equal(output.length, input.length);
    for (const sample of samples) {
      const pointed = output.shift();
      const plain = output.shift();
      assert(pointed && plain);
      assert(pointed[1] <= sample.width + 10 && plain[1] <= sample.width + 10);
      if (sample.width === 420) assert(pointed[2] > 60, "tutorial wraps");
      const first = await checkRaster(pointed, sample.color);
      const second = await checkRaster(plain, sample.color);
      assert.equal(first.equals(second), !/\p{Mark}/u.test(sample.text), sample.text);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
