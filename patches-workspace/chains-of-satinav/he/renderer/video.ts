import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { catalog } from "./catalog.ts";

const csv = catalog();
const root = `${process.env.HOME}/Library/Application Support/Steam/steamapps/common/TheDarkEye Cos/Satinav.app/Contents/Resources/videos/`;
const out = "../video-stage/";
mkdirSync(out, { recursive: true });
function ff(...args: string[]) {
  return execFileSync("ffmpeg", ["-v", "error", "-nostdin", ...args], { encoding: "utf8" });
}
function ass(file: string) {
  return ff("-i", file, "-map", "0:s:m:language:eng", "-f", "ass", "-").replaceAll("\r", "");
}
function hashes(file: string) {
  return ff(
    "-i",
    file,
    "-map",
    "0:v",
    "-map",
    "0:a",
    "-c",
    "copy",
    "-f",
    "streamhash",
    "-hash",
    "sha256",
    "-"
  );
}
function streams(file: string) {
  return execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=index,codec_name:stream_tags=language",
      "-of",
      "csv",
      file,
    ],
    { encoding: "utf8" }
  );
}
for (const name of new Set(
  [...csv.keys()].filter((k) => k.startsWith("video.")).map((k) => k.split("/")[0])
)) {
  assert(/^video\.vv\d{3}$/.test(name));
  const src = root + name,
    target = out + name;
  const metadata = streams(src);
  assert(metadata.includes("stream,4,ass,eng"));
  let n = 0;
  const edited = ass(src).replace(
    /^Dialogue: (?:[^,\n]*,){9}([^\n]*)$/gm,
    (line: string, en: string) => {
      const he = csv.get(`${name}/eng/${++n}`);
      assert(he, `${name} ${n}`);
      assert.equal(he.split("\\N").length, en.split("\\N").length);
      return line.slice(0, -en.length) + he;
    }
  );
  assert(n > 0);
  writeFileSync(`${target}.ass`, edited);
  ff(
    "-y",
    "-i",
    src,
    "-i",
    `${target}.ass`,
    "-map",
    "0:0",
    "-map",
    "0:1",
    "-map",
    "0:2",
    "-map",
    "0:3",
    "-map",
    "1:0",
    "-map",
    "0:5",
    "-map",
    "0:6",
    "-map",
    "0:7",
    "-map",
    "0:8",
    "-map",
    "0:9",
    "-metadata:s:s:1",
    "language=eng",
    "-c",
    "copy",
    "-f",
    "matroska",
    target
  );
  assert.equal(streams(target), metadata);
  assert.equal(hashes(target), hashes(src));
  const cues = (s: string) => s.split("\n").filter((l) => l.startsWith("Dialogue:"));
  assert.deepEqual(cues(ass(target)), cues(edited));
  console.log(name, n, "verified");
}
