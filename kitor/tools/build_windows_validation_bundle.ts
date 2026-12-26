/** Build a portable validation handoff with patch payloads, without owned game data. */
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validate } from "./build_patch_packages";
import { writeZip } from "./zip_store";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIXED = [
  "kitor/src-tauri/src/services/patch_lifecycle.rs",
  "kitor/src-tauri/src/services/patch_backups.rs",
  "kitor/src-tauri/src/services/patch_upgrade.rs",
  "kitor/src-tauri/src/services/reconstruction.rs",
  "kitor/src-tauri/src/services/runtime_cleanup.rs",
  "patches-workspace/pajama/he/payload/xdelta3.exe",
  "kitor/tools/lifecycle-harness/Cargo.toml",
  "kitor/tools/lifecycle-harness/Cargo.lock",
  "kitor/tools/lifecycle-harness/src/bin/validate_owned_games.rs",
  "kitor/tools/build_patch_packages.ts",
  "kitor/tools/zip_store.ts",
  "kitor/tools/hydrate_patch_inputs.ts",
  "kitor/tools/patch-build-inputs.json",
  "kitor/tools/validation_preflight.ts",
  "kitor/tools/validate-patches-windows.ps1",
  "kitor/tools/windows-game-paths.example.json",
  "kitor/tools/WINDOWS_VALIDATION.md",
  "kitor/src-tauri/src/services/bsdiff.rs",
  "kitor/patches/registry.json",
  "patches-workspace/specification.json",
  "patches-workspace/owned-catalog.json",
  "patches-workspace/validation.json",
  "patches-workspace/README.md",
];

export function collectHandoff(root = ROOT): Map<string, Buffer> {
  const inventory = JSON.parse(
    readFileSync(join(root, "patches-workspace/owned-catalog.json"), "utf8")
  );
  const files = new Map<string, Buffer>();
  const add = (relativePath: string) =>
    files.set(relativePath, readFileSync(join(root, relativePath)));
  // Build only the validator, without unrelated game installers and their embedded assets.
  files.set(
    "kitor/tools/lifecycle-harness/src/lib.rs",
    readFileSync(join(root, "kitor/tools/lifecycle-harness/src/validation_lib.rs"))
  );
  for (const name of FIXED) add(name);
  for (const entry of inventory.entries) {
    add(`${entry.directory}/provenance.json`);
    if (!entry.manifest) continue;
    const { assets } = validate(join(root, entry.manifest), "windows");
    add(entry.manifest);
    for (const name of assets.keys()) {
      if (name === "patch.json") continue;
      add(`${entry.directory}/${name}`);
    }
  }
  return files;
}

export function buildWindowsValidationBundle(root = ROOT): string {
  const destination = join(root, "dist/kitor-windows-validation.zip");
  mkdirSync(dirname(destination), { recursive: true });
  writeZip(destination, collectHandoff(root), true);
  console.log(destination);
  console.log(
    `${statSync(destination).size.toLocaleString("en-US")} bytes; includes patch payloads, not original games`
  );
  return destination;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  buildWindowsValidationBundle();
