import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(
  new URL("./patch.json", import.meta.url),
  new URL("../../pajama/he/patch.json", import.meta.url),
  new URL("../../sq6/he/patch.json", import.meta.url)
);

const game = resolve(process.argv[2]);
const hash = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const version = "0.1.0-beta.1";
const builder = join(import.meta.dirname, "stage-dialogue.ts");
process.chdir(import.meta.dirname);
execFileSync(process.execPath, [builder, game], { stdio: "inherit" });
const root = "preview/dialogue/open-roads/he/preview/overlay";
const tool = "../../pajama/he/payload/xdelta3.exe";
const windows_tool_sha256 = "d81f59b2fe5e8589c0ee9782e231c805084f4d23dfade413903a4cad63b4e342";
if (hash(tool) !== windows_tool_sha256) throw Error("Unexpected delta tool");
mkdirSync("payload", { recursive: true });
const windows_tool = "payload/xdelta3.exe";
copyFileSync(tool, windows_tool);
const files = [
  "resources.assets",
  "Managed/Unity.TextMeshPro.dll",
  "Managed/OpenRoadsHebrew.dll",
  "KitorClusters.txt",
  "KitorHebrew.ttf",
].map((relative, i) => {
  const path = "OpenRoads_Data/" + relative;
  const target = join(root, path);
  const installed_sha256 = hash(target);
  const payload = "payload/" + relative.split("/").pop();
  if (i >= 2) {
    copyFileSync(target, payload);
    return {
      path,
      operation: "create",
      installed_sha256,
      source: { kind: "copy", path: payload, sha256: installed_sha256 },
    };
  }
  const original = join(game, path);
  const delta = payload + ".xdelta";
  const decoded = "preview/decoded-" + i;
  execFileSync(resolve(windows_tool), ["-f", "-e", "-A", "-s", original, target, delta]);
  execFileSync(resolve(windows_tool), ["-f", "-d", "-s", original, delta, decoded]);
  if (hash(decoded) !== installed_sha256) throw Error("Delta mismatch " + path);
  return {
    path,
    operation: "modify",
    original_sha256: hash(original),
    installed_sha256,
    source: {
      kind: "xdelta",
      path: delta,
      input: path,
      sha256: hash(delta),
      windows_tool,
      windows_tool_sha256,
    },
  };
});
const manifest = {
  schema_version: 1,
  scummvm_id: "open-roads",
  language: "he",
  version,
  filename: "open-roads-he-" + version + "-windows.zip",
  platforms: { windows: { files } },
};
writeFileSync("patch.windows.candidate.json", JSON.stringify(manifest, null, 2) + "\n");
