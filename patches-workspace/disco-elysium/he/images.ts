import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCanvas, ImageData, Path2D } from "@napi-rs/canvas";
import { decodeImage } from "unity-asset-reader-texture";
import { fontAt, textureBytes, textures } from "./textures.ts";
import { rewriteBundle } from "./unity.ts";

function canvasFor(rgba: Uint8Array, width: number, height: number) {
  const canvas = createCanvas(width, height);
  canvas
    .getContext("2d")
    .putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return canvas;
}

function overlay(
  rgba: Uint8Array,
  width: number,
  height: number,
  text: string,
  font: ReturnType<typeof fontAt>,
  size: number,
  anchor: number,
  center: number,
  left = false,
  opacity = 255
) {
  const canvas = canvasFor(rgba, width, height);
  const ctx = canvas.getContext("2d");
  const run = font.layout(text, {}, "hebr", null, "rtl");
  assert(
    run.glyphs.every((g) => g.id !== 0),
    `Missing label glyph in ${text}`
  );
  const scale = size / font.unitsPerEm;
  const { minX, maxX, minY, maxY } = run.bbox;
  ctx.translate(anchor - (left ? minX : maxX) * scale, center + ((minY + maxY) * scale) / 2);
  ctx.scale(scale, -scale);
  ctx.fillStyle = "white";
  ctx.globalAlpha = opacity / 255;
  for (const [i, glyph] of run.glyphs.entries()) {
    const p = run.positions[i];
    ctx.save();
    ctx.translate(p.xOffset, p.yOffset);
    ctx.fill(new Path2D(glyph.path.toSVG()));
    ctx.restore();
    ctx.translate(p.xAdvance, p.yAdvance);
  }
  return new Uint8Array(ctx.getImageData(0, 0, width, height).data);
}

export async function imageBundle(
  path: string,
  translations: Record<string, string>,
  fontPath: string
) {
  const source = readFileSync(path);
  const english = textures(readFileSync(join(dirname(path), "english")));
  const medium = fontAt(fontPath, 500),
    bold = fontAt(fontPath, 600);
  const labels = new Map([
    ["loading-panel-ar", translations["Buttons/LOAD_SCREEN_PANEL_TEXT"]],
    ["saving-panel-ar", "שומר"],
    ["button-reset-settings-ar", translations["Buttons/SETTINGS_BUTTON_RESET_SETTINGS_TEXT"]],
  ]);
  const next = translations["Buttons/ARCHETYPE_BUTTON_CONTINUE_TEXT"];
  const buttons = new Map<string, [number, number, string]>([
    ["continue-tight-ar", [232, 511, next]],
    ["button_back-ar", [0, 220, "הקודם"]],
    ["button_cancel-ar", [312, 511, translations["Buttons/CONFIRMATION_BUTTON_CANCEL_TEXT"]]],
    ["button_confirm-ar", [322, 511, translations["Buttons/CONFIRMATION_BUTTON_CONFIRM_TEXT"]]],
  ]);
  for (const suffix of ["", "-fys", "-hazy", "-mot", "-psy", "-int"])
    buttons.set(`button-cont${suffix}-ar`, [760, 1024, next]);
  const aliases = new Map([
    ["button_revert 1-ar", "button_revert_highlight"],
    ["button-accept-highlighted-ar", "button-accept"],
  ]);
  const changes = new Map<bigint, Buffer>();
  const rebuilt = new Map<string, Uint8Array>();
  for (const [name, asset] of textures(source)) {
    const { width, height } = asset.data;
    const button = buttons.get(name);
    let pixels: Uint8Array;
    if (button || labels.has(name)) {
      const { rgba } = await decodeImage(asset);
      const bytes = new Uint8Array(rgba);
      const colors = new Uint32Array(bytes.buffer);
      if (button) {
        const [left, right, label] = button;
        const prompt = right === 1024;
        const background = colors[10 * width + left + 2];
        for (let y = prompt ? 48 : 20; y <= (prompt ? 130 : 110); y++) {
          const start = y * width + left;
          colors.fill(
            prompt ? colors[start] : background,
            start,
            y * width + right - (prompt ? 32 : 0)
          );
        }
        const back = name === "button_back-ar";
        pixels = overlay(
          bytes,
          width,
          height,
          label,
          medium,
          57,
          back ? left + 35 : right - 25,
          prompt ? 89 : 61,
          back
        );
      } else {
        const reset = name === "button-reset-settings-ar";
        let top = height,
          right = 0,
          bottom = 0,
          opacity = 0;
        const sample = 4 * (Math.floor(height / 2) * width + 16);
        for (let i = 0; i < colors.length; i++) {
          const alpha = rgba[i * 4 + 3];
          if (alpha) {
            const y = Math.floor(i / width);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y + 1);
            right = Math.max(right, (i % width) + 1);
            opacity = Math.max(opacity, alpha);
          }
          if (reset) bytes.set(rgba.subarray(sample, sample + 3), i * 4);
          else colors[i] = 0;
        }
        pixels = overlay(
          bytes,
          width,
          height,
          labels.get(name)!,
          bold,
          reset ? 34 : bottom - top,
          reset ? width - 24 : right,
          reset ? height / 2 : (top + bottom) / 2,
          false,
          reset ? 255 : opacity
        );
      }
    } else {
      const original = english.get(aliases.get(name) ?? name.replace(/-ar$/, ""));
      assert(original, `Missing English image for ${name}`);
      const img = await decodeImage(original);
      if (img.width === width && img.height === height) pixels = img.rgba;
      else {
        const ctx = createCanvas(width, height).getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(canvasFor(img.rgba, img.width, img.height), 0, 0, width, height);
        pixels = new Uint8Array(ctx.getImageData(0, 0, width, height).data);
      }
    }
    rebuilt.set(name, pixels);
    const flipped = Buffer.alloc(pixels.length);
    const row = width * 4;
    for (let y = 0; y < height; y++)
      flipped.set(pixels.subarray(y * row, (y + 1) * row), (height - y - 1) * row);
    changes.set(asset.reader.pathId, textureBytes(asset, width, height, flipped, 4));
  }
  for (const name of [...labels.keys(), ...buttons.keys()])
    assert(rebuilt.has(name), `Missing interface image ${name}`);
  const output = rewriteBundle(source, changes);
  for (const [name, asset] of textures(output)) {
    const { rgba } = await decodeImage(asset);
    assert(Buffer.from(rgba).equals(rebuilt.get(name)!), `Changed pixels in ${name}`);
    rebuilt.delete(name);
  }
  assert.equal(rebuilt.size, 0);
  return output;
}
