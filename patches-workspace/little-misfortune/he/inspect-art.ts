import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "unity-asset-reader";
import { decodeImage, encodePngCompressed } from "unity-asset-reader-texture";
import { extraArt, otherArt, pages, sceneArt } from "./artwork-text.ts";

const [source, output] = process.argv.slice(2);
if (!source || !output) throw new Error("Pass the Unity Data directory and output directory");
mkdirSync(output, { recursive: true });
const names = readdirSync(source);
const inventory: { file: string; name: string; type: string; id: string }[] = [];
for (const file of names.filter((name) => name.endsWith(".assets"))) {
  const env = load([{ name: file, data: readFileSync(join(source, file)) }]);
  for (const asset of env.assets("Sprite", "Texture2D", "Font", "TextAsset")) {
    inventory.push({ file, name: asset.name, type: asset.type, id: String(asset.pathId) });
  }
}
writeFileSync(join(output, "inventory.json"), JSON.stringify(inventory, null, 2));
const catalog = [
  ...pages.map((page) => ({
    name: page.name,
    file: page.transparent ? "sharedassets54.assets" : "sharedassets4.assets",
  })),
  ...otherArt,
  ...extraArt,
  ...sceneArt,
];
const candidates = inventory.filter(
  (item) =>
    item.type === "Sprite" &&
    (catalog.some((page) => page.name === item.name && page.file === item.file) ||
      /english|engelska|note|letter|sign|poster|newspaper|diary|doll_text|paper_page|message|closeup_map|missingkid|vendingmachine_text/i.test(
        item.name
      ))
);
for (const file of new Set(candidates.map((item) => item.file))) {
  const inputs = names.filter((name) => name === file || name === file + ".resS");
  const env = load(inputs.map((name) => ({ name, data: readFileSync(join(source, name)) })));
  for (const asset of env.assets("Sprite")) {
    if (!candidates.some((item) => item.file === file && item.id === String(asset.pathId)))
      continue;
    try {
      const image = await decodeImage(asset);
      const filename =
        file + "-" + asset.pathId + "-" + asset.name.replace(/[^\w.-]/g, "_") + ".png";
      writeFileSync(
        join(output, filename),
        await encodePngCompressed({ data: image.rgba, width: image.width, height: image.height })
      );
      console.log(filename);
    } catch (error) {
      console.error(file, asset.name, String(error));
    }
  }
}
