/** Validate lifecycle manifests and build deterministic data-only patch ZIPs. */
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { hydratePatchInputs } from "./hydrate_patch_inputs";
import { writeStoredZip } from "./zip_store";

// Manifests are validated field by field below before any ZIP is written.
// biome-ignore lint/suspicious/noExplicitAny: Deserialized manifest structures are checked at runtime.
type Json = any;
export class InvalidPackage extends Error {}
export function requirePackage(condition: unknown, message: string): asserts condition {
  if (!condition) throw new InvalidPackage(message);
}
function fields(value: Json, allowed: string[], required: string[] = []): void {
  requirePackage(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "Expected JSON object"
  );
  const extra = Object.keys(value).filter((key) => !allowed.includes(key));
  requirePackage(!extra.length, `Unsupported fields/status: ${extra.join(", ")}`);
  const missing = required.filter((key) => !(key in value));
  requirePackage(!missing.length, `Missing fields: ${missing.join(", ")}`);
}
export function safeName(value: unknown): string {
  requirePackage(typeof value === "string" && !!value, "Empty or invalid path");
  requirePackage(
    !/[\\:<>"|?*]/u.test(value) && [...value].every((char) => char.charCodeAt(0) >= 32),
    `Unsafe path: ${value}`
  );
  requirePackage(
    value.split("/").every((part) => part && part !== "." && part !== ".." && !/[ .]$/u.test(part)),
    `Unsafe path: ${value}`
  );
  requirePackage(
    !value.split("/").some((part) => /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/iu.test(part)),
    `Reserved Windows path: ${value}`
  );
  return value;
}
function checksum(value: unknown): void {
  requirePackage(typeof value === "string" && /^[0-9a-f]{64}$/iu.test(value), "Invalid SHA256");
}
function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}
function isSymlink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}
function json(path: string): Json {
  return JSON.parse(readFileSync(path, "utf8"));
}
function jsonText(value: Json): Buffer {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
}

export function validate(
  manifestPath: string,
  platform: string
): { manifest: Json; assets: Map<string, Buffer> } {
  hydratePatchInputs(manifestPath);
  const root = realpathSync(dirname(manifestPath));
  requirePackage(!isSymlink(manifestPath), "Manifest cannot be a symlink");
  const provenancePath = join(root, "provenance.json");
  if (existsSync(provenancePath)) {
    requirePackage(
      !["blocked", "no_patch_required", "built_in"].includes(json(provenancePath).status),
      "Provenance marks patch noninstallable"
    );
  }
  const manifest = json(manifestPath);
  fields(
    manifest,
    [
      "schema_version",
      "scummvm_id",
      "language",
      "version",
      "filename",
      "platforms",
      "files",
      "release_revision",
    ],
    ["schema_version", "scummvm_id", "language", "version", "filename", "platforms"]
  );
  requirePackage(manifest.schema_version === 1, "Unsupported schema version");
  requirePackage(
    Number.isSafeInteger(manifest.release_revision ?? 0) && (manifest.release_revision ?? 0) >= 0,
    "release_revision must be a nonnegative safe integer"
  );
  for (const key of ["scummvm_id", "language", "version", "filename"]) {
    safeName(manifest[key]);
    requirePackage(!manifest[key].includes("/"), `${key} must be a single component`);
  }
  requirePackage(
    manifest.platforms &&
      typeof manifest.platforms === "object" &&
      !Array.isArray(manifest.platforms) &&
      platform in manifest.platforms,
    `Missing ${platform} platform`
  );
  for (const plan of Object.values(manifest.platforms) as Json[]) {
    fields(plan, ["files"]);
    requirePackage(Array.isArray(plan.files ?? []), "files must be a list");
  }
  const changes: Json[] = manifest.platforms[platform].files?.length
    ? manifest.platforms[platform].files
    : (manifest.files ?? []);
  requirePackage(Array.isArray(changes) && changes.length > 0, `Empty ${platform} file plan`);
  const assets = new Map<string, Buffer>();
  const targets = new Set<string>();
  function asset(name: unknown, digest: unknown): void {
    name = safeName(name);
    checksum(digest);
    const source = name as string;
    requirePackage(source.toLowerCase() !== "patch.json", "Asset collides with manifest");
    let path = root;
    for (const part of source.split("/")) {
      path = join(path, part);
      requirePackage(!isSymlink(path), `Symlink asset: ${source}`);
    }
    requirePackage(
      isFile(path) && (realpathSync(path) === root || realpathSync(path).startsWith(root + sep)),
      `Missing asset: ${source}`
    );
    const data = readFileSync(path);
    requirePackage(
      createHash("sha256").update(data).digest("hex") === (digest as string).toLowerCase(),
      `SHA256 mismatch: ${source}`
    );
    for (const other of assets.keys())
      requirePackage(
        other === source || other.toLowerCase() !== source.toLowerCase(),
        `Case-colliding assets: ${source}`
      );
    assets.set(source, data);
  }
  for (const change of changes) {
    fields(
      change,
      [
        "path",
        "operation",
        "source",
        "original_sha256",
        "installed_sha256",
        "original_md5",
        "installed_md5",
      ],
      ["path", "operation"]
    );
    const name = safeName(change.path).toLowerCase();
    requirePackage(!targets.has(name), `Duplicate target: ${name}`);
    requirePackage(
      ![...targets].some(
        (target) => name.startsWith(`${target}/`) || target.startsWith(`${name}/`)
      ),
      `Overlapping target: ${name}`
    );
    targets.add(name);
    const operation = change.operation;
    requirePackage(
      ["install", "modify", "create", "delete"].includes(operation),
      `Unsupported operation: ${operation}`
    );
    for (const key of ["original_sha256", "installed_sha256"])
      if (change[key] != null) checksum(change[key]);
    for (const key of ["original_md5", "installed_md5"])
      if (change[key] != null)
        requirePackage(
          typeof change[key] === "string" && /^[0-9a-f]{32}$/iu.test(change[key]),
          "Invalid MD5"
        );
    const source = change.source;
    if (operation === "delete") {
      requirePackage(source == null, "Delete cannot have a source");
      continue;
    }
    requirePackage(
      source && typeof source === "object" && !Array.isArray(source),
      `Missing source: ${name}`
    );
    const kind = source.kind;
    requirePackage(
      ["copy", "bsdiff", "xdelta", "reconstruct"].includes(kind),
      `Unsupported source kind: ${kind}`
    );
    const required = ["kind", "path", "sha256"];
    if (kind !== "copy") required.push("input");
    if (kind === "xdelta") required.push("windows_tool", "windows_tool_sha256");
    fields(source, required, required);
    asset(source.path, source.sha256);
    if (kind !== "copy") safeName(source.input);
    if (kind === "xdelta") asset(source.windows_tool, source.windows_tool_sha256);
  }
  const licenses = join(root, "licenses");
  requirePackage(!isSymlink(licenses), "Symlink licenses directory");
  if (existsSync(licenses)) {
    requirePackage(statSync(licenses).isDirectory(), "licenses must be a directory");
    function visit(directory: string): void {
      for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name)
      )) {
        const path = join(directory, entry.name);
        requirePackage(!entry.isSymbolicLink(), "Symlink license file/directory");
        if (entry.isDirectory()) {
          visit(path);
          continue;
        }
        requirePackage(entry.isFile(), "License must be a regular file");
        requirePackage(
          ["", ".txt", ".md"].includes(extname(path).toLowerCase()),
          "License must be a text file"
        );
        const data = readFileSync(path);
        const decoded = new TextDecoder("utf-8", { fatal: true }).decode(data);
        requirePackage(!decoded.includes("\0"), "License contains binary NUL");
        const name = relative(root, path).split(sep).join("/");
        safeName(name);
        requirePackage(
          ![...assets.keys()].some(
            (other) => other !== name && other.toLowerCase() === name.toLowerCase()
          ),
          "Case-colliding license"
        );
        assets.set(name, data);
      }
    }
    visit(licenses);
  }
  assets.set(
    "patch.json",
    jsonText({ ...manifest, platforms: { [platform]: { files: changes } }, files: [] })
  );
  return { manifest, assets };
}

export function build(
  manifestPath: string,
  output: string,
  options: { universal?: boolean; platform?: string } = {}
): string[] {
  requirePackage(
    !(options.universal && options.platform),
    "Universal packages require both platforms; omit --platform"
  );
  let plans = (options.platform ? [options.platform] : ["windows", "osx"]).map((platform) => ({
    platform,
    ...validate(manifestPath, platform),
  }));
  if (options.universal) {
    for (const platform of Object.keys(plans[0].manifest.platforms).filter(
      (name) => !["windows", "osx"].includes(name)
    ))
      plans.push({ platform, ...validate(manifestPath, platform) });
    const merged = new Map<string, Buffer>();
    for (const plan of plans) for (const [name, data] of plan.assets) merged.set(name, data);
    merged.set("patch.json", jsonText(plans[0].manifest));
    plans = [{ platform: "universal", manifest: plans[0].manifest, assets: merged }];
  }
  mkdirSync(output, { recursive: true });
  const results: string[] = [];
  for (const { platform, manifest, assets } of plans) {
    const name =
      platform === "universal"
        ? manifest.filename
        : `${manifest.scummvm_id}-${manifest.language}-${manifest.version}-${platform}.zip`;
    const destination = join(output, name);
    writeStoredZip(destination, assets);
    results.push(destination);
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.indexOf(name);
  const output = flag("--output") >= 0 ? args[flag("--output") + 1] : "dist/patches";
  const platform = flag("--platform") >= 0 ? args[flag("--platform") + 1] : undefined;
  const universal = args.includes("--universal");
  const check = args.includes("--check");
  const paths: string[] = [];
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--output" || args[index] === "--platform") {
      index++;
      continue;
    }
    if (args[index] === "--universal" || args[index] === "--check") continue;
    if (args[index].startsWith("--")) throw new Error(`Unknown option: ${args[index]}`);
    paths.push(args[index]);
  }
  if (!paths.length || (platform && !["windows", "osx"].includes(platform)))
    throw new Error("Expected manifest paths and supported --platform");
  try {
    requirePackage(
      !(universal && platform),
      "Universal packages require both platforms; omit --platform"
    );
    for (const path of paths) {
      if (check) {
        for (const selected of platform ? [platform] : ["windows", "osx"]) validate(path, selected);
        console.log(`Validated assets and plans: ${path}`);
      } else for (const result of build(path, output, { universal, platform })) console.log(result);
    }
  } catch (error) {
    console.error(`Package rejected: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
