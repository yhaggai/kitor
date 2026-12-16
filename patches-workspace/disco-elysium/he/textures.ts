import { strict as assert } from "node:assert";
import { openSync } from "fontkit";
import { type Asset, load } from "unity-asset-reader";
import { serialize } from "./unity.ts";

export function fontAt(path: string, weight?: number) {
  const font = openSync(path);
  assert("layout" in font, "Expected a single font");
  return weight ? font.getVariation({ wght: weight }) : font;
}
export function textures(source: Buffer) {
  const result = new Map<string, Asset<"Texture2D">>();
  for (const asset of load(source).assets()) {
    if (asset.type === "Texture2D") result.set(asset.name, asset);
  }
  return result;
}

// Unity stores rows bottom first. Inline the replacement instead of changing the shared .resS.
export function textureBytes(
  asset: Asset<"Texture2D">,
  width: number,
  height: number,
  pixels: Buffer,
  format: 1 | 4
) {
  assert.equal(pixels.length, width * height * format);
  const tree = asset.reader.readTypeTree();
  Object.assign(tree, {
    m_Width: width,
    m_Height: height,
    m_CompleteImageSize: pixels.length,
    m_TextureFormat: format,
    m_MipCount: 1,
    "image data": pixels,
    m_StreamData: { offset: 0n, size: 0, path: "" },
  });
  return serialize(asset.reader, tree);
}
