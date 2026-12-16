import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { artwork } from "./artwork.ts";

const destination = resolve("dist/TruberHE-Niqqud.app");
mkdirSync("dist", { recursive: true });
if (existsSync(destination))
  throw Error("Existing preview retained. Move it aside before rebuilding.");
execFileSync(process.execPath, ["scan.ts"], { stdio: "inherit" });
const root = execFileSync(process.execPath, ["probe.ts"], { encoding: "utf8" }).trim();
execFileSync(process.execPath, ["hooks.ts", root], { stdio: "inherit" });
const app = root + "/TruberHE.app";
const data = app + "/Contents/Resources/Data/";
writeFileSync(data + "TruberArt.bin", artwork());
copyFileSync("fonts/OFL.txt", data + "TruberHE-OFL.txt");
const plan: { platforms: { osx: { files: { path: string; installed_sha256: string }[] } } } =
  JSON.parse(readFileSync("patch.osx.candidate.json", "utf8"));
for (const file of plan.platforms.osx.files) {
  const p = file.path.replace(/^Truberbrook\.app\//, "");
  assert.equal(
    createHash("sha256")
      .update(readFileSync(app + "/" + p))
      .digest("hex"),
    file.installed_sha256,
    file.path
  );
}
renameSync(app, destination);
console.log(destination);
