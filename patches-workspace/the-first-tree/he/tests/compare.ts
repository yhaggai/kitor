import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const c = createCanvas(1210, 150),
  g = c.getContext("2d");
g.fillStyle = "#102421";
g.fillRect(0, 0, 1210, 150);
g.fillStyle = "white";
g.font = "18px Arial";
for (const [i, n] of ["english", "short"].entries()) {
  const x = 10 + 600 * i;
  const frame = await loadImage("out/TreeLab.app/Contents/" + n + ".png");
  g.fillText(i ? "Hebrew · Heebo Regular · 112%" : "English · Petita Medium · 100%", x, 28);
  g.drawImage(
    frame,
    frame.width * 0.33,
    frame.height * 0.885,
    frame.width * 0.34,
    frame.height * 0.065,
    x,
    44,
    590,
    73
  );
}
g.font = "14px Arial";
g.fillText("Title prompt  /  Unity captures  /  same scale", 10, 139);
writeFileSync("evidence/title-comparison.png", c.toBuffer("image/png"));
