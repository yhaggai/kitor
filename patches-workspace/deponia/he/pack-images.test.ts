import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { packHook, packImages } from "./pack-images.ts";

test("the packed renderer reads each unique image by its byte range", () => {
  const directory = mkdtempSync(join(tmpdir(), "deponia-images-"));
  try {
    const data = [Buffer.from("first"), Buffer.from("second")];
    const names = data.map((bytes) => createHash("sha256").update(bytes).digest("hex") + ".png");
    for (const [i, name] of names.entries()) writeFileSync(join(directory, name), data[i]!);
    const { bytes, ranges } = packImages(directory, [...names, names[0]!]);
    assert.equal(ranges.size, 2);
    const hook = packHook(
      'local function getSprite(path)\nsprite=graphics.loadFromFile("vispath:"..path)',
      ranges
    );
    for (const [i, name] of names.entries()) {
      const { offset, length } = ranges.get(name)!;
      assert.deepEqual(bytes.subarray(offset, offset + length), data[i]);
      assert(hook.includes(`["kitor-he/${name}"]={${offset},${length}}`));
    }
    assert.throws(() => packImages(directory, ["../bad.png"]));
    writeFileSync(join(directory, names[0]!), "corrupt");
    assert.throws(() => packImages(directory, names));
  } finally {
    rmSync(directory, { recursive: true });
  }
});
