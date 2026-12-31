import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

type Translation = { key: string; english: string; hebrew: string };

type Card = { source: string; hebrew: string; from_s: string; until_s: string };
const seconds = (stamp: string) => stamp.split(":").reduce((n, v) => n * 60 + Number(v), 0);
export function verifyMovies(directory: string, names: string[]) {
  const catalog: Translation[] = parse(readFileSync("translation-catalog.csv"), { columns: true });
  const timings = new Map<string, { startMs: number; durationMs: number }>(
    JSON.parse(readFileSync("review/cinema-recovery.json", "utf8")).map(
      (x: { key: string; startMs: number; durationMs: number }) => [x.key, x]
    )
  );
  assert.equal(timings.size, 182);
  const cards: Card[] = parse(readFileSync("review/opening-art.tsv"), {
    columns: true,
    delimiter: "\t",
    quote: false,
  });
  const expected = new Map<string, string>();
  for (const row of catalog.filter((r) => r.key.startsWith("video/"))) {
    assert(!expected.has(row.key), row.key);
    expected.set(row.key, row.hebrew);
  }
  const titles = Object.groupBy(cards, (c) => c.source.split("/").at(-1)!);
  const timeline: Record<string, { start: number; end: number; text: string }[]> = {};
  const outstanding = new Set(Object.keys(titles));
  for (const name of names) {
    assert(/^video\.vv\d{3}$/.test(name));
    assert(!timeline[name]);
    timeline[name] = [];
    const ass = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        join(directory, name),
        "-map",
        "0:s:m:language:heb",
        "-c",
        "copy",
        "-f",
        "ass",
        "-",
      ],
      { encoding: "utf8" }
    );
    const cues = ass.split(/\r?\n/).filter((line) => line.startsWith("Dialogue:"));
    assert(cues.length > 0, name);
    if (titles[name]) {
      assert(outstanding.delete(name));
      assert.equal(cues.length, titles[name].length, name);
    }
    for (const [i, line] of cues.entries()) {
      const fields = line.split(",");
      const text = fields.slice(9).join(",");
      const start = seconds(fields[1]!);
      const end = seconds(fields[2]!);
      assert(start >= 0 && end > start);
      timeline[name]!.push({ start, end, text: text.replaceAll("\\n", "\n") });
      const key = "video/" + name.slice(-3) + "/" + i;
      const card = titles[name]?.[i];
      if (card) {
        assert.equal(text, card.hebrew, key);
        assert.equal(
          Math.round(seconds(fields[1]!) * 100),
          Math.round(Number(card.from_s) * 100),
          key
        );
        assert.equal(
          Math.round(seconds(fields[2]!) * 100),
          Math.round(Number(card.until_s) * 100),
          key
        );
      } else {
        assert.equal(text, expected.get(key), key);
        const cue = timings.get(key);
        assert(cue, key);
        assert.equal(Math.round(seconds(fields[1]!) * 1000), cue.startMs, key);
        assert.equal(Math.round(seconds(fields[2]!) * 1000), cue.startMs + cue.durationMs, key);
        assert(expected.delete(key));
      }
    }
  }
  assert.equal(expected.size, 0, "Missing subtitle entries");
  assert.equal(outstanding.size, 0, "Missing title movies");
  assert.equal(Object.values(timeline).flat().length, 204);
  return timeline;
}
