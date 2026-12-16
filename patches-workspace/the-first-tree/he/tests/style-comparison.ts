import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const c = createCanvas(1550, 358),
  g = c.getContext("2d");
g.fillStyle = "#0d262b";
g.fillRect(0, 0, c.width, c.height);
g.font = "19px Arial";
g.fillStyle = "#b3e8dd";
g.fillText("Unity  /  36 px", 20, 34);
for (const [j, name] of ["Regular", "Bold", "Italic"].entries()) g.fillText(name, 20, 103 + 92 * j);
for (const [i, n] of ["en", "prev", "he"].entries()) {
  const x = 150 + 465 * i;
  const frame = await loadImage(
    n === "prev" ? "evidence/previous-unity.png" : "out/TreeLab.app/Contents/style-" + n + ".png"
  );
  assert.equal(frame.width, 1100);
  g.textAlign = "center";
  g.fillText(["English · original", "Hebrew · previous", "Hebrew · revised"][i], x + 230, 34);
  for (let j = 0; j < 3; j++) {
    g.drawImage(frame, 245, 163 + 110 * j, 610, 110, x, 57 + 92 * j, 460, 83);
    assert(
      g.getImageData(x, 57 + 92 * j, 460, 83).data.some((v, k) => k % 4 === 0 && v > 180),
      n + " " + j
    );
  }
}
g.font = "15px Arial";
g.fillText(
  "Petita Medium, Petita Bold, Adobe Caslon Pro Italic    /    Heebo at 112% with a 0.25 em lift (0.45 em for credits)    /    All samples shown at the same scale",
  775,
  338
);
writeFileSync("evidence/style-comparison.png", c.toBuffer("image/png"));
