import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { load } from "unity-asset-reader";
import { extraArt, type Ink, otherArt, type Page, pages, sceneArt } from "./artwork-text.ts";

const [source, images, destination] = process.argv.slice(2);
if (!source || !images || !destination)
  throw new Error("Pass original Unity Data, extracted images and output directory");
mkdirSync(destination, { recursive: true });
GlobalFonts.registerFromPath(
  new URL("./fonts/PlaypenSansHebrew.ttf", import.meta.url).pathname,
  "Diary"
);
GlobalFonts.registerFromPath(
  new URL("../../disco-elysium/he/Assistant.ttf", import.meta.url).pathname,
  "Print"
);
GlobalFonts.registerFromPath(
  new URL("./fonts/NotoSerifHebrew.ttf", import.meta.url).pathname,
  "PrintSerif"
);
const colors: Record<Ink, string> = {
  blue: "#303759",
  black: "#33312e",
  orange: "#c77c39",
  teal: "#173941",
  red: "#e7584b",
  yellow: "#df9631",
  white: "#d9d5c6",
  fog: "#000000",
};
function isInk(r: number, g: number, b: number, type: Ink) {
  switch (type) {
    case "blue":
      return b > r + 10 && b > g + 4;
    case "black":
      return r < 105 && g < 105 && b < 105;
    case "orange":
      return r > g + 23 && g > b + 10;
    case "teal":
      return b > r + 10 && g > r + 5 && r < 145;
    case "red":
      return r > g + 30 && r > b + 30;
    case "yellow":
      return r > g + 25 && g > b + 25;
    case "white":
      return r > 128 && g > 128 && b > 112;
    case "fog":
      return false;
  }
}
const allPages: (Page & { file: string })[] = [
  ...pages.map((page) => ({
    ...page,
    file: page.transparent ? "sharedassets54.assets" : "sharedassets4.assets",
  })),
  ...otherArt,
  ...extraArt,
  ...sceneArt,
];
for (const file of new Set(allPages.map((page) => page.file))) {
  const env = load({ name: file, data: readFileSync(join(source, file)) });
  for (const page of allPages.filter((page) => page.file === file)) {
    const transparent = Boolean(page.transparent);
    const asset = [...env.assets("Sprite")].find((asset) => asset.name === page.name);
    if (!asset) throw Error("Missing " + page.name);
    const filename = readdirSync(images).find(
      (name) =>
        name === file + "-" + asset.pathId + "-" + page.name.replace(/[^\w.-]/g, "_") + ".png"
    );
    if (!filename) throw Error("Missing image " + page.name);
    const original = await loadImage(join(images, filename));
    const canvas = createCanvas(original.width, original.height),
      ctx = canvas.getContext("2d");
    const rect = asset.data.rect,
      offset = asset.data.renderData.textureRectOffset;
    // Packed Unity sprites can have opaque padding or neighboring artwork outside their mesh.
    // Bake the shipped mesh into alpha so a standalone texture has exactly the same silhouette.
    const maskCanvas = createCanvas(Math.round(rect.width), Math.round(rect.height));
    const mesh = asset.data.renderData;
    if (!transparent || page.logo) {
      if (!mesh.vertexData || !mesh.indexBuffer || !mesh.subMeshes || !asset.data.pivot)
        throw Error("Missing sprite mesh: " + page.name);
      const positions = mesh.vertexData.channels[0];
      if (
        positions.stream !== 0 ||
        positions.offset !== 0 ||
        positions.format !== 0 ||
        positions.dimension !== 3
      )
        throw Error("Unexpected sprite vertex layout: " + page.name);
      const vertices = Buffer.from(mesh.vertexData.data);
      const indices = Buffer.from(mesh.indexBuffer);
      const maskContext = maskCanvas.getContext("2d");
      maskContext.beginPath();
      for (const sub of mesh.subMeshes) {
        if (sub.topology !== 0 || sub.indexCount % 3 !== 0)
          throw Error("Unexpected sprite triangles: " + page.name);
        for (let i = 0; i < sub.indexCount; i += 3) {
          for (let j = 0; j < 3; j++) {
            const index = indices.readUInt16LE(sub.firstByte + 2 * (i + j)) + (sub.baseVertex ?? 0);
            if (index >= mesh.vertexData.vertexCount)
              throw Error("Invalid sprite vertex: " + page.name);
            const x =
              vertices.readFloatLE(index * 12) * asset.data.pixelsToUnits +
              rect.width * asset.data.pivot.x;
            const y =
              rect.height -
              (vertices.readFloatLE(index * 12 + 4) * asset.data.pixelsToUnits +
                rect.height * asset.data.pivot.y);
            if (j === 0) maskContext.moveTo(x, y);
            else maskContext.lineTo(x, y);
          }
          maskContext.closePath();
        }
      }
      maskContext.fillStyle = "#fff";
      maskContext.fill();
    }
    if (!transparent) ctx.drawImage(original, 0, 0);
    else if (page.logo) {
      // The small decorative stars surround the two wordmarks.
      ctx.drawImage(original, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(
        maskCanvas,
        -Math.round(offset.x),
        -Math.round(rect.height - offset.y - canvas.height)
      );
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 44, canvas.width, 565);
    } else if (page.footer !== undefined) {
      const height = original.height - page.footer;
      ctx.drawImage(
        original,
        0,
        page.footer,
        original.width,
        height,
        0,
        page.footer,
        original.width,
        height
      );
    }
    for (const [
      x,
      y,
      w,
      h,
      text,
      ink = transparent ? "teal" : "blue",
      preferred = transparent ? 38 : 30,
      rotation = page.angle ?? 0,
      panel = false,
    ] of page.blocks) {
      const width = Math.min(w, canvas.width - x),
        height = Math.min(h, canvas.height - y);
      if (ink === "fog") {
        const data = ctx.getImageData(x, y, width, height);
        for (let row = 0; row < height; row++) {
          const samples = Array.from({ length: width }, (_, column) => (row * width + column) * 4);
          const opaque = samples.filter((p) => data.data[p + 3] > 50);
          const best = opaque.sort((a, b) => data.data[b + 3] - data.data[a + 3])[
            Math.floor(opaque.length / 3)
          ];
          if (best === undefined) continue;
          for (const p of samples)
            if (data.data[p + 3] < data.data[best + 3]) {
              data.data[p] = data.data[best];
              data.data[p + 1] = data.data[best + 1];
              data.data[p + 2] = data.data[best + 2];
              data.data[p + 3] = data.data[best + 3];
            }
        }
        ctx.putImageData(data, x, y);
      } else if (!transparent && !panel) {
        const pixels = ctx.getImageData(x, y, width, height),
          data = pixels.data;
        const mask = new Uint8Array(width * height);
        for (let row = 0; row < height; row++)
          for (let col = 0; col < width; col++) {
            const p = (row * width + col) * 4;
            if (!isInk(data[p], data[p + 1], data[p + 2], ink)) continue;
            if (
              page.name === "Page3_Engelska" &&
              ink === "black" &&
              ((x + col - 1438) / 145) ** 2 + ((y + row - 527) / 97) ** 2 > 0.8
            )
              continue;
            for (let dy = -2; dy <= 2; dy++)
              for (let dx = -2; dx <= 2; dx++)
                if (row + dy >= 0 && row + dy < height && col + dx >= 0 && col + dx < width)
                  mask[(row + dy) * width + col + dx] = 1;
          }
        for (let row = 0; row < height; row++) {
          for (let col = 0; col < width; ) {
            if (!mask[row * width + col]) {
              col++;
              continue;
            }
            const start = col;
            while (col < width && mask[row * width + col]) col++;
            const left = Math.max(0, start - 1),
              right = Math.min(width - 1, col);
            const clean =
              page.name === "Page3_Engelska" && ink === "black"
                ? Array.from({ length: width }, (_, i) => i).filter(
                    (i) => !mask[row * width + i] && data[(row * width + i) * 4] > 140
                  )
                : [];
            const sample = clean.length ? clean[Math.floor(clean.length / 2)] : undefined;
            for (let i = start; i < col; i++) {
              const p = (row * width + i) * 4,
                a = (row * width + left) * 4,
                b = (row * width + right) * 4,
                t = (i - left) / Math.max(1, right - left);
              if (page.name.includes("vendingmachine_text_01")) {
                data[p] = 227;
                data[p + 1] = 216;
                data[p + 2] = 62;
              } else if (page.name.includes("lightsletters_01")) {
                data[p + 3] = 0;
              } else {
                for (let channel = 0; channel < 3; channel++)
                  data[p + channel] =
                    sample === undefined
                      ? Math.round(data[a + channel] * (1 - t) + data[b + channel] * t)
                      : data[(row * width + sample) * 4 + channel];
              }
            }
          }
        }
        ctx.putImageData(pixels, x, y);
      }
      const lines = text.split("\n"),
        lineHeight = height / lines.length;
      let size = Math.min(preferred, lineHeight * 0.86);
      const family = page.serif
        ? "PrintSerif"
        : page.printed || (page.logo && text.length > 5)
          ? "Print"
          : "Diary";
      const setFont = () => {
        ctx.font = (page.printed ? "700 " : "500 ") + size + "px " + family;
      };
      setFont();
      while (lines.some((line) => ctx.measureText(line).width > width - 8) && size > 13) {
        size--;
        setFont();
      }
      ctx.fillStyle = page.name === "Wolf_Poster_ENGLISH" ? "#ffebc5" : colors[ink];
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      if (ink === "fog") ctx.globalCompositeOperation = "destination-out";
      ctx.translate(x + width / 2, y + height / 2);
      const angle = (rotation * Math.PI) / 180;
      ctx.rotate(angle);
      if (panel) {
        ctx.fillStyle = "#252522";
        ctx.fillRect(-width / 2, -height / 2, width, height);
        ctx.fillStyle = colors[ink];
      }
      if (angle) {
        const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
        const textHeight = size + (lines.length - 1) * lineHeight;
        const rotatedWidth =
          Math.abs(Math.cos(angle)) * textWidth + Math.abs(Math.sin(angle)) * textHeight;
        const rotatedHeight =
          Math.abs(Math.sin(angle)) * textWidth + Math.abs(Math.cos(angle)) * textHeight;
        const scale = Math.min(
          1,
          (2 * Math.min(x + width / 2, canvas.width - x - width / 2) - 4) / rotatedWidth,
          (2 * Math.min(y + height / 2, canvas.height - y - height / 2) - 4) / rotatedHeight
        );
        ctx.scale(scale, scale);
      }
      for (let line = 0; line < lines.length; line++) {
        const baseline = lineHeight * (line + 0.5) - height / 2;
        if (page.logo) {
          ctx.lineWidth = 14;
          ctx.lineJoin = "round";
          ctx.strokeStyle = "#151511";
          ctx.strokeText(lines[line], -5, baseline + 12);
          ctx.fillStyle = "#eeeeec";
        }
        ctx.fillText(lines[line], 0, baseline);
      }
      ctx.restore();
    }
    if (page.name === "Page3_Engelska") {
      // The handwritten speech bubble is outlined in the same ink as its words.
      // Restore its upper-right outline where the lettering mask touched it.
      ctx.drawImage(original, 1483, 432, 71, 29, 1483, 432, 71, 29);
      ctx.drawImage(original, 1540, 451, 27, 54, 1540, 451, 27, 54);
    }
    // Restore the original untrimmed sprite rectangle so the game retains the exact pivot and scale.
    const full = createCanvas(Math.round(rect.width), Math.round(rect.height));
    const fullContext = full.getContext("2d");
    fullContext.drawImage(
      canvas,
      Math.round(offset.x),
      Math.round(rect.height - offset.y - canvas.height)
    );
    if (!transparent) {
      fullContext.globalCompositeOperation = "destination-in";
      fullContext.drawImage(maskCanvas, 0, 0);
    }
    const variant = page.logo ? "@" + full.width + "x" + full.height : "";
    writeFileSync(join(destination, page.name + variant + ".png"), full.toBuffer("image/png"));
  }
}
