import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

for (const face of ["bold", "italic"]) {
  const c = createCanvas(20 * 66, 17 * 82),
    g = c.getContext("2d");
  for (let page = 1; page <= 6; page++) {
    const image = await loadImage("evidence/glyphs-" + face + "/sheet-" + page + ".png");
    for (let i = 0; i < 63; i++) {
      const n = (page - 1) * 63 + i;
      if (n >= 325) break;
      g.drawImage(
        image,
        (i % 9) * 137 + 35,
        38 + Math.floor(i / 9) * 106,
        66,
        82,
        (n % 20) * 66,
        Math.floor(n / 20) * 82,
        66,
        82
      );
    }
  }
  writeFileSync("out/" + face + ".png", c.toBuffer("image/png"));
}
