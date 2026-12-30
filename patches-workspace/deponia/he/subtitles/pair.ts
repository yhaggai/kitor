import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";

const lines = (file: string) =>
  readFileSync(file, "utf8")
    .trimEnd()
    .split("\n")
    .slice(1)
    .map((r) => r.split("\t"));
const tracks = lines("tracks.tsv");
const cues = lines("video.tsv");
const issues = lines("video-issues.tsv");
const groups = ["master\tpaired\tstart\tend\tenglish"];
const review = ["id\tenglish\thebrew\tscene\tcontext\tissue\tevidence\tdecision\tstatus"];
const seen = new Set<string>();
for (const [file, width, index, count, hash] of tracks) {
  if (width !== "1920" || !hash) continue;
  const pair = tracks.filter(([, w, , , h]) => w === "1024" && h === hash);
  assert.equal(pair.length, 1);
  const [alternate, , otherTrack] = pair[0]!;
  const primary = cues.filter(([k]) => k!.startsWith(file + "." + index + "."));
  const other = cues.filter(([k]) => k!.startsWith(alternate + "." + otherTrack + "."));
  assert.equal(primary.length, Number(count));
  assert.equal(other.length, primary.length);
  for (const [i, row] of primary.entries()) {
    const second = other[i]!;
    assert.deepEqual(row.slice(1), second.slice(1));
    groups.push([row[0], second[0], row[1], row[2], row[5]].join("\t"));
    for (const [track, j] of [
      [primary, row[0]],
      [other, second[0]],
    ] as const) {
      assert(!seen.has(j!));
      seen.add(j!);
      for (const [id, source, issue, evidence, decision] of issues) {
        if (id !== file!.slice(-3) + "." + (i + 1)) continue;
        assert.equal(JSON.parse(row[5]!), source);
        const context = track
          .slice(Math.max(0, i - 2), i + 3)
          .map((r) => r[5])
          .join(" / ");
        review.push(
          [
            j,
            source,
            "",
            j!.split(".").slice(0, 2).join("."),
            context,
            issue,
            evidence,
            decision,
            "pending translation and review",
          ].join("\t")
        );
      }
    }
  }
}
assert.equal(seen.size, cues.length);
writeFileSync("pairs.tsv", groups.join("\n") + "\n");
writeFileSync("video-review-seed.tsv", review.join("\n") + "\n");
console.log({ captions: seen.size, pairs: groups.length - 1, review: review.length - 1 });
