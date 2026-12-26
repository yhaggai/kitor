import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";

const [game, output] = process.argv.slice(2);
GlobalFonts.registerFromPath("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "Hebrew");
const inventory = {
  bubblegum: ["פיסת", "ג׳רקי"],
  "business-card": ["איתן"],
  "club-card": ["מועדון", "חוף גופרית"],
  "death-certificate": ["תעודת", "פטירה"],
  "insurance-policy": ["פוליסת", "ביטוח"],
  "keg-oil-rope": ["רום"],
  lampoil: ["שמן"],
  magnet: ["הצחוק", "הגדול"],
  paste: ["דבק"],
  "recipe-book": ["מתכונים"],
  "rum-keg": ["רום"],
  "secret-plans": ["סודי ביותר"],
};
for (const layer of ["objects", "objects_layers"]) {
  const source = join(game, "hd", layer);
  await mkdir(join(output, layer), { recursive: true });
  for (const file of await readdir(source)) {
    const match = /^0003_(.+)-icon-object_\d+\.png$/.exec(file);
    const key = match?.[1] ?? "";
    const count = ["one", "two", "three", "four", "five"].indexOf(key.split("-")[0]) + 1;
    const sign = /^0067_cemetery-(stan-sign|open-sign)_\d+\.png$/.test(file);
    const neon = file === "0061_hotelbar-neon_0000.png";
    if (!Object.hasOwn(inventory, key) && !key.includes("death") && !sign && !neon) continue;
    const img = await loadImage(join(source, file));
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    function label(
      text: string,
      x: number,
      y: number,
      width: number,
      height: number,
      bg: string,
      ink: string,
      angle = 0
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = bg;
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.fillStyle = ink;
      ctx.font = `${height * 0.91}px Hebrew`;
      ctx.fillText(text, 0, 0, width * 0.95);
      ctx.restore();
    }
    if (sign && file.includes("open-sign"))
      label("פתוח", 111, 77, 126, 51, "#785a26", "#43120d", -0.34);
    else if (sign) {
      ctx.beginPath();
      ctx.moveTo(70, 166);
      ctx.quadraticCurveTo(81, 126, 120, 105);
      ctx.quadraticCurveTo(128, 36, 185, 35);
      ctx.quadraticCurveTo(212, 32, 236, 69);
      ctx.lineTo(309, 77);
      ctx.lineTo(302, 151);
      ctx.quadraticCurveTo(167, 134, 106, 204);
      ctx.closePath();
      ctx.fillStyle = "#f1c353";
      ctx.fill();
      label("איתן", 193, 126, 202, 58, "#f1c353", "#891714", -0.21);
      label("ביטוח", 177, 68, 92, 32, "#f1c353", "#74100b", -0.18);
    } else if (neon) {
      label("שתו", 142, 66, 195, 60, "#ca8937", "#ffe2a6", -0.05);
      label("גרוג", 325, 46, 144, 64, "#c68732", "#d2ff2f", -0.13);
    } else {
      ctx.scale(img.width / 180, img.height / 112);
      const words = inventory[key as keyof typeof inventory];
      const paper = "#f5e3b9",
        blue = "#193e90",
        brown = "#572b19";
      if (key === "bubblegum") {
        label(words[0], 88, 47, 48, 23, "#c79759", brown);
        label(words[1], 90, 71, 49, 24, "#c79759", brown);
      } else if (key === "business-card") label(words[0], 84, 55, 122, 28, paper, "#b33716", -0.08);
      else if (key === "club-card") {
        label("חוף", 90, 32, 54, 15, blue, paper);
        label("גופרית", 90, 51, 132, 20, paper, blue);
        label("מועדון", 90, 73, 55, 20, blue, paper);
      } else if (key === "death-certificate") {
        label(words[0], 91, 35, 69, 14, "#eac16e", brown);
        label(words[1], 91, 49, 69, 14, "#eac16e", brown);
      } else if (key === "insurance-policy") {
        label(words[0], 106, 32, 57, 12, blue, paper, -0.07);
        label(words[1], 102, 42, 51, 12, blue, paper, -0.07);
      } else if (key === "keg-oil-rope") label(words[0], 117, 57, 51, 31, "#98471e", paper, -1.57);
      else if (key === "lampoil") label(words[0], 88, 79, 54, 20, "#bc8532", brown);
      else if (key === "magnet") {
        label(words[0], 90, 32, 64, 25, "#d6922f", brown);
        label(words[1], 90, 79, 84, 27, "#d6922f", brown);
      } else if (key === "paste") label(words[0], 101, 78, 46, 17, "#d84316", paper, -0.1);
      else if (key === "recipe-book") label(words[0], 90, 42, 66, 17, blue, paper);
      else if (key === "rum-keg") label(words[0], 90, 53, 46, 19, "#975325", paper);
      else if (key === "secret-plans") label(words[0], 92, 56, 74, 14, "#edbb67", "#b02a0e", -0.51);
      else if (count) {
        const spacing = [0, 0, 54, 51, 41, 31][count];
        const center = [0, 95, 80, 90, 90, 90][count];
        for (let j = 0; j < count; j++) {
          const x = center + (j - (count - 1) / 2) * spacing;
          const y = (count === 1 ? 85 : count === 2 ? 81 : 78) - (x - 90) * 0.06;
          label("מוות", x, y, count === 1 ? 48 : spacing - 1, 13, "#e8ac47", brown, -0.06);
        }
      } else continue;
    }
    await writeFile(join(output, layer, file), canvas.toBuffer("image/png"));
  }
}
