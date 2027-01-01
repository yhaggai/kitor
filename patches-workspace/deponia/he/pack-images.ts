import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The poster detail and the main menu sign are the only static image inputs.
export const artwork = [
  "5f52f7a9df45f2281cb7396b9c4f12824c3c75d2e49fc3730ad4361e0c938a6b.png",
  "f3875b23155cfeb367c8c7c2545d27ce82f5784dc10b86f4875b09c740001842.png",
] as const;

export function checkArtworkReferences(hook: string) {
  const names = new Set(Array.from(hook.matchAll(/kitor-he\/([^"\s/]+\.png)/g), (m) => m[1]!));
  assert.deepEqual([...names].sort(), artwork, "Unexpected or missing static PNG dependency");
  assert(!hook.includes("captions.bin"), "Obsolete movie caption archive");
}

export function packImages(directory: string, names: Iterable<string>) {
  const ranges = new Map<string, { offset: number; length: number }>();
  const images: Buffer[] = [];
  let offset = 0;
  for (const name of new Set(names)) {
    assert.match(name, /^[a-f0-9]{64}\.png$/);
    const bytes = readFileSync(join(directory, name));
    assert.equal(createHash("sha256").update(bytes).digest("hex") + ".png", name);
    ranges.set(name, { offset, length: bytes.length });
    offset += bytes.length;
    images.push(bytes);
  }
  return { bytes: Buffer.concat(images), ranges };
}

export function packHook(hook: string, ranges: Map<string, { offset: number; length: number }>) {
  const index = Array.from(
    ranges,
    ([name, range]) => `["kitor-he/${name}"]={${range.offset},${range.length}},`
  ).join("\n");
  const loader = readFileSync(join(import.meta.dirname, "packed-reader.lua"), "utf8");
  return hook
    .replace(
      "local function getSprite(path)",
      `local offsets={\n${index}\n}\n${loader}local function getSprite(path)`
    )
    .replace('sprite=graphics.loadFromFile("vispath:"..path)', "sprite=loadPacked(path)")
    .replace('graphics.loadFromFile("vispath:kitor-he/', 'getSprite("kitor-he/');
}
