import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import { centeredText, maskRegion, paint, pixel, type Rect, uiStrings } from "./artwork.ts";
import { unpoint, visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

const directory = "ui/saveloadmenu/en";
const back = visualOrder(unpoint(uiStrings().get(373)!));

function repaintReturn(image: RgbaImage, box: Rect, hover: boolean) {
  const [left, top] = box;
  const { width, height, mask } = maskRegion(
    image,
    box,
    ([r, g, b, a]) => a > 190 && (hover ? r > g + 32 && r > b + 32 : g > 135 && b > 110),
    3
  );
  for (let y = 0; y < height; y++) {
    const source = pixel(image, left - 6, y + top);
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]) paint(image, left + x, top + y, source);
    }
  }
  centeredText(image, box, [back], { points: 65, fill: hover ? "#a2331b" : "#fff4ef" });
}

const [input, output] = process.argv.slice(2);
if (!output) throw new Error("Usage: bun build-saveload-menu.ts ATLAS_EXPORT OUTPUT");
mkdirSync(join(output, directory), { recursive: true });
for (let i = 0; i < 2; i++) {
  const name = `en_saveloadmenu_bundle_pk_a0${i}.png`;
  const image = PNG.sync.read(readFileSync(join(input, directory, name)));
  repaintReturn(image, [258, 8, 448, 68], false);
  if (i === 0) repaintReturn(image, [63, 1096, 250, 1156], true);
  const title = [542, 11, 881, 160] as const;
  for (let y = title[1]; y < title[3]; y++) {
    for (let x = title[0]; x < title[2]; x++) paint(image, x, y, pixel(image, 537, y));
  }
  const label = [visualOrder(i === 0 ? "שמירה" : "טעינה")];
  centeredText(image, title, label, { points: 110, fill: "#292321", offset: [7, 8] });
  centeredText(image, title, label, { points: 110, fill: "#e5b487" });
  writeFileSync(join(output, directory, name), PNG.sync.write(image));
}
