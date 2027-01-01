import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "csv-parse/sync";
import { movieCues } from "./movie-cues.ts";
import { selective } from "./niqqud.ts";

test("each movie variant uses the original timings and logical Hebrew by cue ID", () => {
  const tracks = movieCues();
  const rows: string[][] = parse(readFileSync("subtitles/video-catalog.csv"), { from_line: 2 });
  const script = new Map(
    rows.map(([key, en, he]) => {
      assert(key && en !== undefined && he !== undefined);
      return [key, selective(he, en)];
    })
  );
  const timings = [];
  const texts = new Set<string>();
  for (const [name, cues] of Object.entries(tracks)) {
    const id = [...script.keys()].find((key) => key?.startsWith(name + "."));
    assert(id);
    const prefix = id.slice(0, id.lastIndexOf("."));
    for (const [i, cue] of cues.entries()) {
      const key = prefix + "." + (i + 1);
      assert.deepEqual(cue, { start: cue.start, end: cue.end, text: script.get(key) }, key);
      assert(script.delete(key));
      texts.add(cue.text);
      timings.push([key, cue.start, cue.end]);
    }
  }
  assert.equal(script.size, 0);
  assert.equal(texts.size, 135);
  // Steam 214351 English ASS events, in video file and cue order.
  assert.equal(
    createHash("sha256").update(JSON.stringify(timings)).digest("hex"),
    "2909404f11bd5cdf1edd7f319fd541246245234736533e3acf2637e1cea0507e"
  );
});
