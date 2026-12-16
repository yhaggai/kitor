import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { surface } from "../font.ts";

function pixels(data: Uint8ClampedArray, width: number, height: number) {
  let left = width,
    right = -1,
    top = height,
    bottom = -1;
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]) {
      const x = (i / 4) % width,
        y = Math.floor(i / 4 / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  assert(
    left > 0 && right < width - 1 && top > 0 && bottom < height - 1 && right >= left,
    "empty or clipped"
  );
  return { left, right, top, bottom };
}
for (const face of ["regular", "bold", "italic"] as const) {
  const dir = "evidence/glyphs" + (face === "regular" ? "" : "-" + face);
  mkdirSync(dir, { recursive: true });
  const source = readFileSync("the-first-tree-contributions.csv", "utf8");
  const letters = Array.from({ length: 27 }, (_, i) => String.fromCharCode(0x5d0 + i));
  const clusters = [...new Set([...letters, ...(source.match(/[א-ת]\p{M}*/gu) ?? [])])].sort();
  const bounds = [];
  const cols = 9,
    rows = 7,
    w = 137,
    h = 106;
  const codes = (text: string) =>
    Array.from(text, (c) => c.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase());
  for (let start = 0; start < clusters.length; start += cols * rows) {
    const page = 1 + start / (rows * cols);
    const canvas = createCanvas(w * cols, h * rows + 38),
      g = canvas.getContext("2d");
    g.fillStyle = "#10252e";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = "16px Arial";
    g.fillStyle = "white";
    g.fillText(
      "Heebo " +
        face +
        " 60 px   /   Hebrew and niqqud   /   gold baseline, blue body guide   /   U+ codes   /   " +
        page,
      16,
      24
    );
    for (const [i, cluster] of clusters.slice(start, start + rows * cols).entries()) {
      const x = (i % cols) * w,
        y = Math.floor(i / cols) * h + 38;
      const { canvas: cell, ctx, draw } = surface(w, 86, 60, face);
      draw(cluster, w / 2, 59);
      const b = pixels(ctx.getImageData(0, 0, w, 86).data, w, 86);
      bounds.push({ cluster, codes: codes(cluster), page, cell: i + 1, ...b, baseline: 59 });
      g.fillStyle = "#275774";
      g.fillRect(x + 1, y + 24, w - 2, 1);
      g.fillStyle = "#94723c";
      g.fillRect(x + 1, y + 59, w - 2, 1);
      g.drawImage(cell, x, y);
      g.font = "11px Menlo";
      g.fillStyle = "#beccd4";
      g.textAlign = "center";
      g.fillText(codes(cluster).join(" "), x + w / 2, y + 98, w - 2);
    }
    writeFileSync(dir + "/sheet-" + page + ".png", canvas.toBuffer("image/png"));
  }
  writeFileSync(dir + "/bounds.json", JSON.stringify(bounds, null, 2));
  console.log(face, clusters.length, "cells");
}
const files = readFileSync("out/TreeHE/labels.tsv", "utf8")
  .trim()
  .split("\n")
  .map((row) => row.split("\t")[1]);
for (const key of files) {
  const pic = await loadImage("out/TreeHE/" + key + ".png");
  const g = createCanvas(pic.width, pic.height).getContext("2d");
  g.drawImage(pic, 0, 0);
  try {
    pixels(g.getImageData(0, 0, pic.width, pic.height).data, pic.width, pic.height);
  } catch {
    throw new Error("Clipped or empty " + key);
  }
}
console.log(files.length, "textures");
