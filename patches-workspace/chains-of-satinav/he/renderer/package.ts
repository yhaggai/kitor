import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = "/tmp/satinav-build/";
const game = `${process.env.HOME}/Library/Application Support/Steam/steamapps/common/TheDarkEye Cos/Satinav.app/Contents/Resources/`;
const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const pristine = readFileSync("../pristine.sha256", "utf8");
const { files, scripts } = JSON.parse(readFileSync(`${root}overlay-files.json`, "utf8"));
const payload = "../payload/";
mkdirSync(payload, { recursive: true });
const tool = "payload/xdelta3.exe";
copyFileSync("../../../pajama/he/payload/xdelta3.exe", `../${tool}`);
const toolHash = hash(`../${tool}`);
const changes = [];
for (const name of files) {
  const source = `${root}resources/${name}`;
  copyFileSync(source, payload + name);
  const sha256 = hash(source);
  changes.push({
    path: `Contents/Resources/${name}`,
    operation: "create",
    source: { kind: "copy", path: `payload/${name}`, sha256 },
    installed_sha256: sha256,
  });
}
const videos = readdirSync("../video-stage").filter((n) => /^video\.vv\d{3}$/.test(n));
assert.equal(videos.length, 24);
for (const name of [...scripts, ...videos.map((n) => `videos/${n}`)]) {
  const input = game + name;
  const original_sha256 = hash(input);
  assert(pristine.includes(`${original_sha256}  ./Satinav.app/Contents/Resources/${name}\n`), name);
  const output = name.startsWith("videos/")
    ? `../video-stage/${name.slice(7)}`
    : `${root}resources/${name}`;
  const file = `${name.replaceAll("/", "-")}.xdelta`;
  const delta = payload + file;
  execFileSync("xdelta3", ["-f", "-e", "-A", "-s", input, output, delta]);
  execFileSync("xdelta3", ["-f", "-d", "-s", input, delta, `${root}decoded`]);
  const installed_sha256 = hash(output);
  assert.equal(hash(`${root}decoded`), installed_sha256);
  const path = `Contents/Resources/${name}`;
  changes.push({
    path,
    operation: "modify",
    original_sha256,
    installed_sha256,
    source: {
      kind: "xdelta",
      input: path,
      path: `payload/${file}`,
      sha256: hash(delta),
      windows_tool: tool,
      windows_tool_sha256: toolHash,
    },
  });
  console.log(name);
}
const manifest = {
  schema_version: 1,
  scummvm_id: "chains-of-satinav",
  language: "he",
  version: "0.1.0",
  release_revision: 1,
  filename: "chains-of-satinav-he-0.1.0-osx.zip",
  platforms: { osx: {} },
  files: changes,
};
writeFileSync("../patch.osx.candidate.json", `${JSON.stringify(manifest, null, 2)}\n`);
console.log(changes.length);
