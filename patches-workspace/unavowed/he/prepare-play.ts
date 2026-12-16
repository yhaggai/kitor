import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const source =
  homedir() + "/Library/Application Support/Steam/steamapps/common/Unavowed/Unavowed.app";
const resources = "/Contents/Resources/";
const hash = (file: string) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const original = hash(source + resources + "ac2game.dat");
assert.equal(original, "e21c5c4d9c10e8d7688ecdbfeea6c06b29878b6f4a0d2d435e5c82b485a9ec41");
const run = (...args: string[]) => execFileSync(process.execPath, args, { stdio: "inherit" });
run("inventory.ts");
const play = fs.realpathSync(".") + "/local-play";
fs.mkdirSync(play, { recursive: true, mode: 0o700 });
assert.equal(fs.realpathSync(play), play);
const pair = fs.mkdtempSync(play + "/pair-");
const records = [];
for (const [edition, args] of [
  ["HebrewPlain", ["--plain"]],
  ["Hebrew", []],
] as const) {
  const temp = fs.mkdtempSync("/private/tmp/unavowed-hebrew.");
  const app = temp + "/Unavowed.app";
  execFileSync("/bin/cp", ["-cR", source, app]);
  run("build.ts", temp, ...args);
  run("audit.ts");
  const dest = app + resources;
  const config = fs.readFileSync(dest + "acsetup.cfg", "latin1");
  assert(config.split(/\r?\n/).includes("translation=" + edition));
  for (const file of ["Hebrew.tra", "HebrewPlain.tra"]) assert.equal(hash(dest + file), hash(file));
  for (const file of ["audio.vox", "speech.vox"])
    assert.equal(hash(dest + file), hash(source + resources + file));
  records.push({
    edition,
    archive: hash(dest + "ac2game.dat"),
    dictionary: hash(dest + edition + ".tra"),
  });
  fs.renameSync(app, pair + "/" + edition + ".app");
  fs.rmdirSync(temp);
}
assert.notEqual(records[0].archive, records[1].archive);
assert.equal(hash(source + resources + "ac2game.dat"), original);
fs.writeFileSync(pair + "/build.json", JSON.stringify({ original, records }, null, 2) + "\n");
const link = play + "/current";
if (fs.existsSync(link)) assert(fs.lstatSync(link).isSymbolicLink());
fs.symlinkSync(pair.slice(play.length + 1), pair + ".link");
fs.renameSync(pair + ".link", link);
console.log("Prepared both editions in", pair);
