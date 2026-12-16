import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readEntry, withArchive } from "./archive.ts";

export interface SubtitleBox {
  x: number;
  y: number;
  flags: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Read ID-addressed subtitle rectangles embedded in SMUSH frames.
 * The classic container stores four-byte tags and big-endian lengths.
 * All numeric fields inside the fixed-size TRES payload are little-endian.
 */
export function subtitleBoxes(video: Buffer): Map<number, SubtitleBox[]> {
  if (video.length < 8 || video.toString("ascii", 0, 4) !== "ANIM")
    throw new Error("Expected a SMUSH animation");
  const boxes = new Map<number, Map<string, SubtitleBox>>();
  function scan(start: number, end: number, topLevel = false): void {
    for (let cursor = start; cursor < end; ) {
      if (end - cursor < 8) throw new Error(`Truncated SMUSH chunk at ${cursor}`);
      const tag = video.toString("ascii", cursor, cursor + 4);
      const size = video.readUInt32BE(cursor + 4);
      const payload = cursor + 8;
      const limit = payload + size;
      if (limit > end) throw new Error(`Truncated SMUSH ${tag} chunk at ${cursor}`);
      if ((topLevel && tag === "ANIM") || (!topLevel && tag === "FRME")) {
        scan(payload, limit);
      } else if (tag === "TRES") {
        if (size !== 18) throw new Error(`Unexpected SMUSH subtitle record size ${size}`);
        const id = video.readUInt16LE(payload + 16);
        const signature = video.subarray(payload, payload + 14).toString("hex");
        const forms = boxes.get(id) ?? new Map();
        forms.set(signature, {
          x: video.readInt16LE(payload),
          y: video.readInt16LE(payload + 2),
          flags: video.readUInt16LE(payload + 4),
          left: video.readInt16LE(payload + 6),
          top: video.readInt16LE(payload + 8),
          width: video.readInt16LE(payload + 10),
          height: video.readInt16LE(payload + 12),
        });
        boxes.set(id, forms);
      }
      cursor = limit + (size & 1);
    }
  }
  scan(0, video.length, true);
  return new Map([...boxes].map(([id, forms]) => [id, [...forms.values()]]));
}

function main() {
  const [archive, output] = process.argv.slice(2);
  if (!archive || !output) throw new Error("Usage: bun cinematic-layout.ts FULL.DATA OUTPUT.csv");
  const result = withArchive(archive, (fd, index) => {
    const lines = ["video,id,x,y,flags,left,top,width,height"];
    let movies = 0;
    let cues = 0;
    for (const name of [...index.keys()]
      .filter((name) => /^(?:data|video)[/\\].+\.san$/.test(name))
      .sort()) {
      const boxes = subtitleBoxes(readEntry(fd, index.get(name)!));
      movies++;
      cues += boxes.size;
      for (const [id, variants] of [...boxes].sort(([a], [b]) => a - b)) {
        for (const { x, y, flags, left, top, width, height } of variants) {
          lines.push(
            [name.replaceAll("\\", "/"), id, x, y, flags, left, top, width, height].join(",")
          );
        }
      }
    }
    return { lines, movies, cues };
  });
  writeFileSync(output, `${result.lines.join("\r\n")}\r\n`, { flag: "wx" });
  console.log(`Read ${result.cues} cue IDs across ${result.movies} SMUSH videos`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
