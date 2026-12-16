import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadImage } from "@napi-rs/canvas";
import { names } from "./art-names.ts";

interface Entry {
  url: string;
  key: string;
  bytes: number;
  sha256: string;
}
type Pair = { en: Entry; he: Entry };
const a: { game: Entry; banner: Pair; cover: Pair } = JSON.parse(
  readFileSync("artwork.json", "utf8")
);
function get(url: string) {
  return execFileSync("curl", ["-fsS", "--retry", "2", "--max-time", "60", url], {
    maxBuffer: 16 * 1024 * 1024,
  });
}
for (const item of [a.game, a.cover.en, a.cover.he, a.banner.en, a.banner.he]) {
  const bytes = get(item.url);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
  assert.equal(bytes.length, item.bytes);
  console.log(item.key, bytes.length);
  if (item === a.game) {
    let p = 0;
    for (const name of names) {
      const size = bytes.readUInt8(p++);
      assert.equal(bytes.toString("utf8", p, p + size), name);
      p += size;
      const length = bytes.readUInt32LE(p);
      p += 4;
      const layer = await loadImage(bytes.subarray(p, p + length));
      assert(layer.width > 0 && layer.height > 0, name);
      p += length;
    }
    assert.equal(p, bytes.length);
    assert.equal(new Set(names).size, 46);
    console.log("Verified all 46 artwork layers");
    continue;
  }
  const img = await loadImage(bytes);
  console.log(img.width, img.height);
  if (item.key.startsWith("covers/"))
    for (const width of [240, 480, 960]) {
      const variant = await loadImage(
        get(
          "https://assets.kitor.click/cdn-cgi/image/width=" +
            width +
            ",fit=scale-down,quality=85,format=auto/" +
            item.key
        )
      );
      assert.equal(variant.width, Math.min(width, img.width));
      console.log(width, variant.width, variant.height);
    }
}
