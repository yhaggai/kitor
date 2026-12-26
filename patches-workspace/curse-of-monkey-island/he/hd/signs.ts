import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";

const [game, output] = process.argv.slice(2);
GlobalFonts.registerFromPath(join(import.meta.dirname, "fonts/DavidLibre-Bold.ttf"), "Signs");
// Coordinates are in the original 640×480 room space, measured against the HD art.
type Sign = [number, number, number, number, number, string, string, string[]];
const rooms: Record<number, Sign[]> = {
  2: [[320, 418, 465, 51, 0, "#050505", "#b5cafa", ["הקופים מאזינים..."]]],
  16: [
    [136, 228, 43, 96, 0.08, "#b48b6a", "#3c2219", ["ארוחת", "עסקית", "רגל עוף", "וכוס", "גרוג"]],
    [614, 192, 35, 33, -0.36, "#d99e43", "#361912", ["לחמניות", "ודכדוך"]],
  ],
  19: [[237, 159, 40, 16, -0.17, "#705440", "#221716", ["יוריק"]]],
  20: [[279, 178, 40, 16, -0.15, "#866748", "#241519", ["יוריק"]]],
  26: [[320, 32, 147, 28, -0.035, "#644039", "#241a2c", ["ברימסטון", "מועדון חוף"]]],
  30: [[145, 226, 28, 20, -0.24, "#b94a16", "#310e05", ["מסטיק"]]],
  31: [[497, 265, 32, 12, 0.07, "#e0b12a", "#1e160b", ["חוצים"]]],
  39: [
    [214, 116, 56, 31, 0.07, "#c9c5a2", "#593921", ["פוארטו", "פויו"]],
    [404, 184, 65, 11, -0.59, "#d5d8bb", "#513421", ["צוקי פרייר"]],
    [317, 382, 110, 35, 0, "#f4cd88", "#4b2715", ["מפרץ", "פויו"]],
  ],
  63: [
    [179, 198, 128, 64, -0.63, "#58473d", "#1e1511", ["גבינה מותכת", "למריחה", "אריזה משפחתית"]],
  ],
  67: [
    [468, 178, 56, 21, -0.21, "#ebbc54", "#731710", ["ביטוח איתן"]],
    [497, 244, 36, 13, -0.25, "#e5be6d", "#701710", ["פתוח"]],
  ],
  68: [[355, 461, 65, 16, 0.02, "#62381b", "#241506", ["פיו הזקן"]]],
  71: [
    [257, 375, 54, 17, -0.26, "#237b94", "#101a22", ["מרק טוב"]],
    [410, 344, 49, 12, -0.29, "#1e647c", "#091824", ["זה אוכל"]],
  ],
  81: [
    [177, 329, 49, 42, 0, "#197329", "#fff4d6", ["הצחוק", "הגדול"]],
    [324, 403, 14, 17, 0, "#d19451", "#efe9c4", ["א"]],
    [322, 458, 18, 22, 0, "#d79c51", "#efe9c4", ["ב"]],
  ],
  83: [[612, 308, 36, 17, 0.19, "#a43c44", "#301516", ["רום"]]],
};
for (const mode of ["backgrounds", "widescreen"]) {
  const scale = mode === "backgrounds" ? 4 : 3;
  for (const [id, signs] of Object.entries(rooms)) {
    const file = `bg_${id.padStart(4, "0")}.png`;
    const img = await loadImage(join(game, "hd", mode, file));
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.translate((img.width - 640 * scale) / 2, 0);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [x, y, width, height, angle, paper, ink, lines] of signs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const shade = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
      shade.addColorStop(0, paper + "e8");
      shade.addColorStop(0.4, paper);
      shade.addColorStop(0.8, paper);
      shade.addColorStop(1, paper + "ed");
      ctx.fillStyle = shade;
      if (id === "67" && x < 480) {
        ctx.fillStyle = "#f0c75b";
        ctx.beginPath();
        ctx.ellipse(6, -12, 15, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.fillStyle = ink;
      const spacing = height / lines.length;
      ctx.font = `${spacing * 0.95}px Signs`;
      for (const [i, line] of lines.entries()) {
        ctx.fillText(line + "\u200f", 0, (i + 0.5) * spacing - height / 2, width * 0.95);
      }
      ctx.restore();
    }
    await writeFile(join(output, mode, file), canvas.toBuffer("image/png"));
  }
}
