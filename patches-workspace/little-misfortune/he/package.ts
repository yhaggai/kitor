import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(
  new URL("./patch.json", import.meta.url),
  new URL("../../pajama/he/patch.json", import.meta.url)
);

const [mac, win, work] = process.argv.slice(2).map((x) => resolve(x));
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const sha = (file: string) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
type Change = {
  path: string;
  operation: "create" | "modify";
  installed_sha256: string;
  original_sha256?: string;
  source: { path: string; sha256: string } & (
    | { kind: "copy" }
    | { kind: "xdelta"; input: string; windows_tool: string; windows_tool_sha256: string }
  );
};
const platforms: Record<string, { files: Change[] }> = {};
const pkg = {
  schema_version: 1,
  scummvm_id: "little-misfortune",
  language: "he",
  version: "0.1.3",
  release_revision: 4,
  filename: "little-misfortune-he-0.1.3.zip",
  platforms,
};
fs.mkdirSync("payload", { recursive: true });
fs.copyFileSync("../../pajama/he/payload/xdelta3.exe", "payload/xdelta3.exe");
const decoder = "payload/xdelta3.exe";
const helper = "LittleMisfortuneHebrewMenu.dll";
fs.copyFileSync(join(work, "final-build", helper), "payload/" + helper);
const assets = [
  "translations.tsv",
  "menu.tsv",
  "probe.txt",
  "glyphs.tsv",
  "plain.tsv",
  "atlas.png",
];
for (const name of assets) fs.copyFileSync(join(work, "atlas-final", name), "payload/" + name);
fs.mkdirSync("payload/art", { recursive: true });
const art = fs
  .readdirSync(join(work, "art-he"))
  .filter((name) => name.endsWith(".png"))
  .sort();
if (art.length === 0) throw Error("No localized artwork generated");
for (const name of art) fs.copyFileSync(join(work, "art-he", name), join("payload/art", name));
fs.writeFileSync("payload/steam_appid.txt", "714120\n");
for (const [platform, root, dir, build, expected] of [
  [
    "osx",
    mac,
    "Contents/Resources/Data/Managed/",
    "final-build",
    "e5385546edd5527cfff2cc7acb54e1fc6f914469bca723f832193e9fbb0fa4eb",
  ],
  [
    "windows",
    win,
    "Little Misfortune_Data/Managed/",
    "win-build",
    "80871d4b6d7636c03080cdd8e4b52fce92d8be6c446f6d7c51b7bc6bafb90503",
  ],
]) {
  const dll = "Assembly-CSharp.dll",
    path = dir + dll,
    input = join(root, path),
    output = join(work, build, dll),
    delta = "payload/" + platform + ".xdelta";
  if (sha(input) !== expected) throw Error("Unsupported " + platform + " assembly");
  execFileSync("xdelta3", ["-f", "-e", "-S", "none", "-A", "-s", input, output, delta]);
  const files: Change[] = [
    {
      path,
      operation: "modify",
      original_sha256: expected,
      installed_sha256: sha(output),
      source: {
        kind: "xdelta",
        input: path,
        path: delta,
        sha256: sha(delta),
        windows_tool: decoder,
        windows_tool_sha256: sha(decoder),
      },
    },
  ];
  function add(path: string, name: string) {
    const src = "payload/" + name,
      hash = sha(src);
    files.push({
      path,
      operation: "create",
      installed_sha256: hash,
      source: { kind: "copy", path: src, sha256: hash },
    });
  }
  add(dir + helper, helper);
  for (const name of assets) add(dir + "KitorHebrewProbe/" + name, name);
  for (const name of art) add(dir + "KitorHebrewProbe/art/" + name, "art/" + name);
  add((platform === "osx" ? "Contents/MacOS/" : "") + "steam_appid.txt", "steam_appid.txt");
  pkg.platforms[platform] = { files };
}
fs.writeFileSync("patch.json", JSON.stringify(pkg, null, 2) + "\n");
