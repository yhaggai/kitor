import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const lines = (f: string) => readFileSync(f, "utf8").trimEnd().split("\n");
const pairs = lines("pairs.tsv")
  .slice(1)
  .map((l) => l.split("\t"));
const source = new Map(
  lines("video.tsv")
    .slice(1)
    .map((l) => {
      const r = l.split("\t");
      return [r[0]!, r];
    })
);
const catalog = new Map<string, string>(),
  passes = ["id\tpass\tmodel\teffort\tsource\treview"];
for (const phase of ["draft", "editorial", "proof"]) {
  const file = "video." + phase;
  if (!existsSync(file)) break;
  const edits = new Set<string>();
  for (const line of lines(file)) {
    if (!line || line.startsWith("#")) continue;
    const [id, ...words] = line.split(" ");
    const he = words.join(" ");
    assert(
      id && he && /[א-ת]/.test(he) && /[\u05b0-\u05bc]/.test(he) && !/[a-z0-9]/i.test(he),
      line
    );
    assert(!edits.has(id));
    edits.add(id);
    assert.equal(catalog.has(id), phase !== "draft");
    catalog.set(id, he);
  }
  assert.equal(catalog.size, pairs.length);
  for (const [id, alternate] of pairs) {
    const short = id!.slice(8, 11) + "." + id!.split(".").at(-1);
    assert(catalog.has(short), short);
    for (const key of [id, alternate])
      passes.push(
        [key, phase, "gpt-6.3-astra", "low", file, edits.has(short) ? "authored" : "retained"].join(
          "\t"
        )
      );
  }
}
const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
const seconds = (s: string) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0);
const csv = ["key,english,hebrew"],
  speed = ["id\tlettersPerSecond\thebrew"];
const translated = new Map<string, string>();
for (const [id, alt, start, end, raw] of pairs) {
  const short = id!.slice(8, 11) + "." + id!.split(".").at(-1);
  const he = catalog.get(short)!;
  const cps = he.replace(/\p{M}/gu, "").length / (seconds(end!) - seconds(start!));
  if (cps > 17) speed.push([id, cps.toFixed(1), he].join("\t"));
  const en = JSON.parse(raw!) as string;
  assert.deepEqual(en.match(/<[^>]+>|\{[^}]+\}|\\N|\d+/g), he.match(/<[^>]+>|\{[^}]+\}|\\N|\d+/g));
  for (const key of [id!, alt!]) {
    assert(!translated.has(key) && source.get(key)![5] === raw);
    csv.push([key, en, he].map(quote).join(","));
    translated.set(key, he);
  }
}
assert.equal(translated.size, 270);
mkdirSync("he", { recursive: true });
for (const row of lines("tracks.tsv").slice(1)) {
  const [file, , n, count] = row.split("\t");
  if (n === "none") continue;
  const prefix = file + "." + n;
  const src = readFileSync("source/" + prefix + ".ass", "utf8");
  let i = 0;
  const dst = src.replace(/^Dialogue:.*$/gm, (line) => {
    const key = prefix + "." + ++i;
    const en = JSON.parse(source.get(key)![5]!) as string;
    assert(line.endsWith("," + en) && en.length);
    return line.slice(0, -en.length) + translated.get(key)!;
  });
  assert.equal(i, Number(count));
  const path = "he/" + prefix + ".ass";
  writeFileSync(path, dst);
  assert.equal(readFileSync(path, "utf8"), dst);
}
for (const [file, rows] of Object.entries({
  "video-catalog.csv": csv,
  "video-passes.tsv": passes,
  "speed.tsv": speed,
}))
  writeFileSync(file, rows.join("\n") + "\n");
console.log({ events: translated.size, fast: speed.length - 1, passes: passes.length - 1 });
