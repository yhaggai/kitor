import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { parse } from "csv-parse/sync";
import sharp from "sharp";

const root = process.cwd();
type Cue = { sprite: string; start: number; end: number };
const tracks: Record<string, Cue[]> = JSON.parse(
  readFileSync(join(root, "movie-layer/cues.json"), "utf8")
);
const script = new Map(
  (parse(readFileSync("subtitles/video-catalog.csv"), { from_line: 2 }) as string[][]).map(
    ([key, , he]) => [key, he]
  )
);
test("subtitle images cover each variant, preserve cue order and fit the 16:9 viewport", async () => {
  const seen = new Map<string, string>();
  const keys = new Set(script.keys());
  assert.equal(Object.keys(tracks).length, 24);
  for (const row of readFileSync(join(root, "subtitles/tracks.tsv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)) {
    const [name, , index, total] = row.split("\t");
    assert(name && index && total);
    if (index === "none") {
      assert(!tracks[name]);
      continue;
    }
    const cues = tracks[name];
    assert(cues && cues.length === Number(total));
    let lastEnd = 0;
    for (const [i, { sprite, start, end }] of cues.entries()) {
      const id = name + "." + index + "." + (i + 1);
      assert(keys.delete(id));
      const text = script.get(id);
      assert(text);
      assert(start >= lastEnd && end > start, id + " overlap");
      lastEnd = end;
      assert.match(sprite, /^[a-f0-9]{64}\.png$/);
      if (seen.has(text)) assert.equal(sprite, seen.get(text));
      else {
        const bytes = readFileSync(join(root, "movie-layer", sprite));
        assert.equal(createHash("sha256").update(bytes).digest("hex") + ".png", sprite);
        const meta = await sharp(bytes).metadata();
        assert(
          meta.hasAlpha && meta.width * 1.38 < 1728 && meta.height * 1.38 < 270,
          id + " outside subtitle area"
        );
        seen.set(text, sprite);
      }
    }
  }
  assert.equal(keys.size, 0);
  assert.equal(seen.size, 135);
});
