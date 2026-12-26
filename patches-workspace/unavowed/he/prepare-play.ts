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
const staged = fs.mkdtempSync(play + "/build-");
const temp = fs.mkdtempSync("/private/tmp/unavowed-hebrew.");
const app = temp + "/Unavowed.app";
execFileSync("/bin/cp", ["-cR", source, app]);
run("build.ts", temp);
run("audit.ts");
const dest = app + resources;
const config = fs.readFileSync(dest + "acsetup.cfg", "latin1");
assert(config.split(/\r?\n/).includes("translation=Hebrew"));
for (const file of ["Hebrew.tra", "HebrewPlain.tra", "audio.vox", "speech.vox"]) {
  const expected = file.endsWith(".tra") ? file : source + resources + file;
  assert.equal(hash(dest + file), hash(expected));
}
assert.equal(hash(source + resources + "ac2game.dat"), original);
fs.renameSync(app, staged + "/Unavowed.app");
for (const edition of ["Hebrew", "HebrewPlain"]) {
  fs.symlinkSync("Unavowed.app", staged + "/" + edition + ".app");
}
fs.rmdirSync(temp);
const link = play + "/current";
if (fs.existsSync(link)) assert(fs.lstatSync(link).isSymbolicLink());
fs.symlinkSync(staged.slice(play.length + 1), staged + ".link");
fs.renameSync(staged + ".link", link);
console.log("Prepared both translations in", staged);
