import { strict as assert } from "node:assert";
import { copyFileSync, readFileSync } from "node:fs";
import { visual } from "./extend.ts";

const root = process.argv[2];
if (!root || !/^\/private\/tmp\/TruberHE-[\w-]+$/.test(root))
  throw Error("Expected isolated test root");
const log = readFileSync(root + "/switch.log", "utf8");
assert.doesNotMatch(log, /Exception:|\[HE\] missing|picker mismatch/);
assert.match(log, /\[HE\] loaded 3670/);
assert.match(log, /\[TEST\] end/);
const labels: Record<string, string> = JSON.parse(readFileSync("ui.json", "utf8"));
const phases = log.split("[TEST] ").filter((s) => /^(before|hebrew|english) /.test(s));
assert.equal(phases.length, 3);
for (const [index, name] of ["before", "hebrew", "english"].entries()) {
  const phase = phases[index]!;
  assert(phase.startsWith(name + " " + (index === 1 ? 12 : 0) + " / 13 voice=0 active=True"));
  const output = log.slice(log.indexOf("[TEST] " + phase)).split(/\[HE\]|\[TEST\] end/)[0]!;
  const rows = [...output.matchAll(/^\[TEST\] TMP \S+ (.+?) -> (.+)$/gm)];
  assert.equal(new Set(rows.map((row) => row[1])).size, 7);
  for (const [, key, value] of rows) assert.equal(value, index === 1 ? visual(labels[key!]!) : key);
  const image: string = root + "/TruberHE.app/Contents/" + name + ".png";
  assert.equal(readFileSync(image).readUInt32BE(0), 0x89504e47);
  copyFileSync(image, "audit/menu-" + name + ".png");
}
console.log("English → Hebrew → English verified on seven menu labels, voice unchanged");
