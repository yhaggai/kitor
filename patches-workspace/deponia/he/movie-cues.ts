import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { lettering } from "./lettering.ts";

const out = process.cwd();
const dest = join(out, "movie-layer");
mkdirSync(dest, { recursive: true });
const cells: string[][] = parse(readFileSync("subtitles/video-catalog.csv"), { from_line: 2 });
const byId = new Map(cells.map(([id, , he]) => [id, he]));
assert.equal(byId.size, 270);
const stamp = (s: string) =>
  Math.round(1000 * s.split(":").reduce((a, b) => 60 * a + Number(b), 0));
const movies: Record<string, { start: number; end: number; sprite: string }[]> = {};
const sprites = new Map<string, string>();
for (const row of readFileSync(join(out, "subtitles/tracks.tsv"), "utf8")
  .trim()
  .split("\n")
  .slice(1)) {
  const [name, , track, total] = row.split("\t");
  if (track === "none") continue;
  assert(name && track && /^video\.vv\d{3}$/.test(name));
  const events = readFileSync(join(out, "subtitles/display", name + "." + track + ".ass"), "utf8")
    .split("\n")
    .filter((l) => l.startsWith("Dialogue:"));
  assert.equal(events.length, Number(total));
  const cues: { start: number; end: number; sprite: string }[] = [];
  movies[name] = cues;
  for (const [i, event] of events.entries()) {
    const key = name + "." + track + "." + (i + 1),
      text = byId.get(key);
    assert(text, key);
    byId.delete(key);
    const [, from, to] = event.split(",");
    assert(from && to);
    const start = stamp(from),
      end = stamp(to);
    assert(end > start);
    let sprite = sprites.get(text);
    if (!sprite) {
      const bytes = await lettering(text, "white", 1040);
      sprite = createHash("sha256").update(bytes).digest("hex") + ".png";
      writeFileSync(join(dest, sprite), bytes);
      sprites.set(text, sprite);
    }
    cues.push({ start, end, sprite });
  }
}
assert.equal(byId.size, 0);
assert.equal(Object.keys(movies).length, 24);
writeFileSync(join(dest, "cues.json"), JSON.stringify(movies));
console.log(sprites.size, "unique images");
