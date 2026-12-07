/** Build a portable validation handoff with patch payloads, without owned game data. */
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { validate } from "./build_patch_packages";
import { writeZip } from "./zip_store";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIXED = [
  "kitor/src-tauri/src/services/patch_lifecycle.rs",
  "kitor/src-tauri/src/services/registry_service.rs",
  "kitor/src-tauri/src/services/apply_bsdiff.py",
  "kitor/src-tauri/src/services/bsdiff.rs",
  "kitor/patches/registry.json",
  "patches-workspace/specification.json",
  "patches-workspace/owned-catalog.json",
  "patches-workspace/validation.json",
  "patches-workspace/README.md",
];
const allowed = new Set([".ts", ".py", ".ps1", ".json", ".md", ".toml", ".lock", ".rs"]);

export function collectHandoff(root = ROOT): Map<string, Buffer> {
  const inventory = JSON.parse(
    readFileSync(join(root, "patches-workspace/owned-catalog.json"), "utf8")
  );
  const files = new Map<string, Buffer>();
  const add = (relativePath: string) =>
    files.set(relativePath, readFileSync(join(root, relativePath)));
  function visit(directory: string): void {
    for (const item of readdirSync(directory, { withFileTypes: true })) {
      if (["target", "__pycache__"].includes(item.name)) continue;
      const path = join(directory, item.name);
      if (item.isDirectory()) visit(path);
      else if (item.isFile() && allowed.has(extname(path)))
        add(relative(root, path).split(sep).join("/"));
    }
  }
  visit(join(root, "kitor/tools"));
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
