import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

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
