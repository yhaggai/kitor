import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

type Translation = { key: string; english: string; hebrew: string };

import { validateLine } from "./controls.ts";

const [src, out, catalog] = process.argv.slice(2);
assert(src && out && catalog);
const rows: Translation[] = parse(readFileSync(catalog), { columns: true });
const clips = Object.groupBy(
  rows.filter((r) => r.key.startsWith("video/")),
  (r) => r.key.split("/")[1]!
);
const art: { source: string; hebrew: string; from_s: string; until_s: string }[] = parse(
  readFileSync("review/opening-art.tsv"),
  { columns: true, delimiter: "\t", quote: false }
);
const cards = Object.groupBy(art, (r) => r.source.slice(-3));
const ff = (...args: string[]) =>
  execFileSync("ffmpeg", ["-v", "error", ...args], { encoding: "utf8" });
const streams = (file: string) =>
  JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "stream=index,codec_name,start_time:stream_disposition=default,forced:stream_tags=language",
        "-of",
        "json",
        file,
      ],
      { encoding: "utf8" }
    )
  ).streams as { index: number; codec_name: string; tags?: { language: string } }[];
const extract = (file: string, n: number) =>
  ff("-i", file, "-map", "0:" + n, "-c", "copy", "-f", "ass", "-");
const hashes = (file: string) =>
  ff("-i", file, "-map", "0:v", "-map", "0:a", "-c", "copy", "-f", "streamhash", "-");
const time = (s: string) =>
  "0:" +
  String(Math.floor(Number(s) / 60)).padStart(2, "0") +
  ":" +
  (Number(s) % 60).toFixed(2).padStart(5, "0");
const cues = (s: string) =>
  s
    .split("\n")
    .filter((l) => l.startsWith("Dialogue:"))
    .map((l) => l.trimEnd());
assert.equal(Object.keys(clips).length, 18);
assert.equal(art.length, 22);
mkdirSync(out);
const reference = extract(join(src, "video.vv004"), 3).split("Dialogue:")[0]!;
const report: Record<string, string> = {};
for (const number of [...Object.keys(cards), ...Object.keys(clips)].sort()) {
  assert(/^\d{3}$/.test(number));
  const name = "video.vv" + number;
  const input = join(src, name),
    dest = join(out, name);
  const before = streams(input);
  const lines = clips[number] ? extract(input, 3).split("\n") : reference.trimEnd().split("\n");
  const indexes = lines.flatMap((s, i) => (s.startsWith("Dialogue:") ? [i] : []));
  const translations = clips[number] ?? [];
  assert.equal(indexes.length, translations.length);
  const used = new Set<number>();
  for (const r of translations) {
    validateLine(r.key, r.english, r.hebrew);
    const i = indexes[Number(r.key.split("/")[2])];
    assert(i !== undefined && !used.has(i) && lines[i]!.trimEnd().endsWith("," + r.english), r.key);
    used.add(i);
    const line = lines[i]!.trimEnd();
    lines[i] = line.slice(0, line.length - r.english.length) + r.hebrew;
  }
  for (const r of cards[number] ?? []) {
    assert(Number(r.until_s) > Number(r.from_s) && /[א-ת]/u.test(r.hebrew));
    lines.push(
      "Dialogue: 0," +
        time(r.from_s) +
        "," +
        time(r.until_s) +
        ",Default,,0000,0000,0000,," +
        r.hebrew
    );
  }
  const ass = lines.join("\n") + "\n";
  writeFileSync(dest + ".ass", ass);
  const last = before.length;
  ff(
    "-copyts",
    "-i",
    input,
    "-i",
    dest + ".ass",
    "-map",
    "0",
    "-map",
    "1:0",
    "-metadata:s:" + last,
    "language=heb",
    "-disposition:" + last,
    "0",
    "-c",
    "copy",
    "-fflags",
    "+bitexact",
    "-avoid_negative_ts",
    "disabled",
    "-f",
    "matroska",
    dest
  );
  const after = streams(dest);
  const normalize = (s: (typeof before)[number]) => ({ ...s, tags: s.tags ?? {} });
  assert.deepEqual(after.slice(0, last).map(normalize), before.map(normalize));
  assert.equal(after.length, last + 1);
  assert.equal(after[last]?.tags?.language, "heb");
  assert.equal(hashes(input), hashes(dest));
  for (const stream of before)
    if (stream.codec_name === "ass")
      assert.equal(extract(input, stream.index), extract(dest, stream.index));
  assert.deepEqual(cues(extract(dest, last)), cues(ass));
  report[name] = createHash("sha256").update(readFileSync(dest)).digest("hex");
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(name, cues(ass).length);
}
