import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import { drawVisual, measureVisual } from "./artwork.ts";
import { visualOrder } from "./render-hebrew.ts";

const [source, output] = process.argv.slice(2);
if (!source || !output)
  throw new Error("Usage: bun build-catalog-art.ts STEAM_ART_DIRECTORY OUTPUT");
mkdirSync(output, { recursive: true });

function title(
  ctx: SKRSContext2D,
  text: string,
  center: number,
  baseline: number,
  size: number,
  ink: string,
  shadow: string
) {
  const visual = visualOrder(text);
  const x = center - measureVisual(visual, size).width / 2;
  drawVisual(ctx, visual, x, baseline + Math.round(size / 24), size, shadow, shadow);
  drawVisual(ctx, visual, x, baseline, size, ink);
}

const coverSource = await loadImage(join(source, "steam-library-cover.jpg"));
const cover = createCanvas(coverSource.width, coverSource.height);
const coverCtx = cover.getContext("2d");
coverCtx.drawImage(coverSource, 0, 0);
writeFileSync(join(output, "cover-en.webp"), cover.toBuffer("image/webp", 92));
title(coverCtx, "הילוך שיא", cover.width / 2, 176, 50, "#882b18", "#efc466");
writeFileSync(join(output, "cover-he.webp"), cover.toBuffer("image/webp", 92));

const heroSource = await loadImage(join(source, "steam-library-hero.jpg"));
const banner = createCanvas(heroSource.height * 3, heroSource.height);
const bannerCtx = banner.getContext("2d");
bannerCtx.drawImage(heroSource, 0, 0);
title(bannerCtx, "הילוך שיא", 1490, 285, 132, "#ffbe4a", "#4a2118");
title(bannerCtx, "הגרסה המחודשת", 1490, 365, 47, "#fbe4c2", "#4a2118");
writeFileSync(join(output, "banner-he.webp"), banner.toBuffer("image/webp", 90));
