import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { selective } from "./niqqud.ts";

type Cue = { start: number; end: number; text: string };
const source = (name: string) => readFileSync(join(import.meta.dirname, "subtitles", name), "utf8");

function milliseconds(time: string) {
  assert.match(time, /^\d+:\d{2}:\d{2}\.\d{2}$/);
  return Math.round(1000 * time.split(":").reduce((a, b) => 60 * a + Number(b), 0));
}

export function movieCues() {
  const rows: string[][] = parse(source("video-catalog.csv"), { from_line: 2 });
  const byId = new Map(rows.map(([id, en, text]) => [id, selective(text!, en!)]));
  assert.equal(rows.length, 270);
  assert.equal(byId.size, rows.length);
  const movies: Record<string, Cue[]> = {};
  // First three columns of subtitles/extract.ts's video.tsv, without game dialogue.
  for (const row of source("movie-timing.tsv").trimEnd().split("\n").slice(1)) {
    const [id, from, to] = row.split("\t");
    assert(id && from && to);
    const match = /^(video\.vv\d{3})\.\d+\.(\d+)$/.exec(id);
    assert(match && match[1], id);
    movies[match[1]] ??= [];
    const cues = movies[match[1]];
    assert.equal(Number(match[2]), cues.length + 1, id);
    const text = byId.get(id);
    assert(text && text.trim(), id);
    byId.delete(id);
    const start = milliseconds(from);
    const end = milliseconds(to);
    assert(start >= (cues.at(-1)?.end ?? 0) && end > start, id);
    cues.push({ start, end, text });
  }
  assert.equal(byId.size, 0);
  assert.equal(Object.keys(movies).length, 24);
  return movies;
}

if (import.meta.main) {
  const dest = process.argv[2] ?? "movie-layer";
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, "cues.json"), JSON.stringify(movieCues()));
}
