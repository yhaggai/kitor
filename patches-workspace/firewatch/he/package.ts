import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = import.meta.dirname;
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const version = "0.1.0-beta.1";
mkdirSync(join(root, "payload"), { recursive: true });
const windows_tool = "payload/xdelta3.exe";
const decoder = join(root, "../../pajama/he/payload/xdelta3.exe");
const windows_tool_sha256 = hash(decoder);
assert.equal(
  windows_tool_sha256,
  "d81f59b2fe5e8589c0ee9782e231c805084f4d23dfade413903a4cad63b4e342"
);
copyFileSync(decoder, join(root, windows_tool));
const license = "payload/OFL.txt";
copyFileSync(join(root, "../../truberbrook/he/fonts/OFL.txt"), join(root, license));
const sha256 = hash(join(root, license));

function build(platform: "windows" | "osx", game: string) {
  const mac = platform === "osx";
  const data = mac ? "Firewatch.app/Contents/Resources/Data/" : "Firewatch_Data/";
  const exe = mac ? "Firewatch.app/Contents/MacOS/Firewatch" : "Firewatch.exe";
  assert.equal(
    hash(join(game, exe)),
    mac
      ? "3fccd29657098af651b473668b732fe98f0a249d6ef33fc5f738700cb12341f9"
      : "170aa58530cefbd07f24b1a10c95bb8cc1dde8cb36642627d1e4d976fa92d7c0"
  );
  using staging = mkdtempDisposableSync(join(tmpdir(), "firewatch-he-"));
  const stage = staging.path;
  execFileSync(process.execPath, [join(root, "build.ts"), join(game, data), stage], {
    stdio: "inherit",
  });
  execFileSync(process.execPath, [join(root, "artwork.ts"), join(game, data), stage], {
    stdio: "inherit",
  });
  const plugin = "payload/" + platform + "-FirewatchHebrew.dll";
  copyFileSync(join(stage, "Managed/FirewatchHebrew.dll"), join(root, plugin));
  const pluginHash = hash(join(root, plugin));
  const artwork = {
    path: data + "Managed/FirewatchHebrew.dll",
    operation: "create",
    installed_sha256: pluginHash,
    source: { kind: "copy", path: plugin, sha256: pluginHash },
  };
  const files = [
    "globalgamemanagers",
    "resources.assets",
    "sharedassets1.assets",
    "sharedassets2.assets",
    "Managed/Assembly-CSharp.dll",
  ].map((name) => {
    const path = data + name;
    const original = join(game, path);
    const next = join(stage, name);
    const asset = "payload/" + platform + "-" + name.replace("/", "-") + ".xdelta";
    const delta = join(stage, "diff-" + name.replace("/", "-"));
    const env = { ...process.env };
    delete env.XDELTA;
    execFileSync("xdelta3", ["-e", "-S", "none", "-A", "-s", original, next, delta], { env });
    const decoded = next + ".decoded";
    execFileSync("xdelta3", ["-d", "-s", original, delta, decoded], { env });
    const installed_sha256 = hash(next);
    assert.equal(hash(decoded), installed_sha256);
    copyFileSync(delta, join(root, asset));
    return {
      path,
      operation: "modify",
      original_sha256: hash(original),
      installed_sha256,
      source: {
        kind: "xdelta",
        input: path,
        path: asset,
        sha256: hash(delta),
        windows_tool,
        windows_tool_sha256,
      },
    };
  });
  const notice = {
    path: data + "FirewatchHE-OFL.txt",
    operation: "create",
    installed_sha256: sha256,
    source: { kind: "copy", path: license, sha256 },
  };
  return { files: [...files, notice, artwork] };
}

assert(process.argv[2] && process.argv[3], "Supply Mac and Windows Steam roots");
const osx = build("osx", resolve(process.argv[2]));
const windows = build("windows", resolve(process.argv[3]));
const manifest = {
  schema_version: 1,
  release_revision: 1,
  scummvm_id: "firewatch",
  language: "he",
  version,
  filename: "firewatch-he-" + version + ".zip",
  platforms: { osx, windows },
};
writeFileSync(join(root, "patch.json"), JSON.stringify(manifest, null, 2) + "\n");
if (!process.argv.includes("--stage-only"))
  execFileSync(
    "bun",
    [
      join(root, "../../../kitor/tools/build_patch_packages.ts"),
      "--universal",
      "--output",
      join(root, "dist"),
      join(root, "patch.json"),
    ],
    { stdio: "inherit" }
  );
console.log("Verified all ten decoded files.");
