import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, writeFileSync } from "node:fs";

const root =
  process.env.HOME +
  "/Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/steamapps/content/app_214340/depot_214351/Deponia.app/Contents/Resources/videos/";
const tracks = ["file\twidth\tindex\tcount\thash"],
  events = ["key\tstart\tend\tstyle\tname\ttext"];
type Stream = { codec_name: string; width: number; index: number; tags?: { language: string } };
for (const name of readdirSync(root)
  .filter((n) => /^video\.vv\d{3}$/.test(n))
  .sort()) {
  const file = root + name;
  const streams: Stream[] = JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", file], {
      encoding: "utf8",
    })
  ).streams;
  const width = streams[0]!.width;
  const en = streams.filter((s) => s.codec_name === "ass" && s.tags?.language === "eng");
  if (!en.length) {
    tracks.push([name, width, "none", 0, ""].join("\t"));
    continue;
  }
  assert.equal(en.length, 1);
  const idx = en[0]!.index,
    prefix = name + "." + idx;
  const ass = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", file, "-map", "0:" + idx, "-c:s", "copy", "-f", "ass", "pipe:1"],
    { encoding: "utf8" }
  );
  writeFileSync("source/" + prefix + ".ass", ass);
  const rows = ass
    .split(/\r?\n/)
    .filter((l) => l.startsWith("Dialogue:"))
    .map((l, i) => {
      const fields = l.split(",");
      const data = [
        fields[1],
        fields[2],
        fields[3],
        fields[4],
        JSON.stringify(fields.slice(9).join(",")),
      ].join("\t");
      events.push(prefix + "." + (i + 1) + "\t" + data);
      return data;
    });
  tracks.push(
    [
      name,
      width,
      idx,
      rows.length,
      createHash("sha256").update(rows.join("\n")).digest("hex"),
    ].join("\t")
  );
}
assert.equal(tracks.length, 43);
assert.equal(events.length, 271);
writeFileSync("tracks.tsv", tracks.join("\n") + "\n");
writeFileSync("video.tsv", events.join("\n") + "\n");
