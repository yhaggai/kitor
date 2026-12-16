import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { dialogue } from "./layout.ts";

const root = mkdtempSync("/private/tmp/TruberHE-");
const dest = root + "/TruberHE.app/Contents/Resources/Data/";
mkdirSync(dest + "Managed", { recursive: true });
for (const name of readdirSync(".").filter((n) => /\.(ts|cs)$/.test(n) || n === "names.json"))
  copyFileSync(name, root + "/" + name);
for (const name of ["fonts", "node_modules"]) symlinkSync(resolve(name), root + "/" + name);
const key = "e_pr_auss_05a_GRE021";
const value = "שְׁמִי גְּרֶטְשֶׁן. אֲנִי אַנְתְּרוֹפּוֹלוֹגִית.";
const edits = { ["2:speech/" + key]: value };
const edited = execFileSync(
  "bun",
  [
    "-e",
    `
 import {apply} from "../../../tools/contribution-worker/src/csv.ts"
 import {catalog} from "../../../tools/contribution-worker/src/catalogs.ts"
 const source=await Bun.file("translation-catalog.csv").text()
 process.stdout.write(await apply(source,${JSON.stringify(edits)},catalog("truberbrook")))
`,
  ],
  { maxBuffer: 8 * 1024 ** 2 }
);
writeFileSync(root + "/translation-catalog.csv", edited);
for (const args of [["scan.ts"], ["hooks.ts", root]])
  execFileSync(process.execPath, args, { cwd: root });
const bytes = readFileSync(dest + "TruberHE.bin");
let offset = 4;
function field() {
  let n = 0,
    shift = 0,
    b: number;
  do {
    b = bytes.readUInt8(offset++);
    n |= (b & 127) << shift;
    shift += 7;
  } while (b & 128);
  const start = offset;
  offset += n;
  return bytes.toString("utf8", start, offset);
}
const result = new Map<string, string>();
for (let i = 0; i < bytes.readUInt32LE(); i++) result.set(field(), field());
assert.equal(result.size, 7340);
const subtitle = "se_ks_tana_26_GRE303";
assert.ok(result.has("plain:" + subtitle));
assert.notEqual(result.get(subtitle), result.get("plain:" + subtitle));
assert.equal(offset, bytes.length);
assert.equal(result.get("s" + key), dialogue(value));
console.log("Local Worker edit verified in binary dialogue table");
