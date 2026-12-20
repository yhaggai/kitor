/** Restore content-addressed patch build inputs from Cloudflare R2. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

interface Segment {
  bundle: string;
  offset: number;
  size: number;
}
interface Asset {
  destination: string;
  size: number;
  sha256: string;
  executable: boolean;
  segments: Segment[];
}
interface Bundle {
  key: string;
  size: number;
}
export interface BuildInputs {
  schema_version: number;
  assets: Asset[];
  bundles: Record<string, Bundle>;
}
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const origin = "https://assets.kitor.click";
const digestPattern = /^[a-f0-9]{64}$/u;

export function safeName(name: string): string {
  if (
    !name ||
    /[\\:<>"|?*]/u.test(name) ||
    [...name].some((character) => character.charCodeAt(0) < 32) ||
    name
      .split("/")
      .some(
        (part) =>
          !part ||
          part === "." ||
          part === ".." ||
          /[ .]$/u.test(part) ||
          /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/iu.test(part)
      )
  )
    throw new Error(`Unsafe path: ${name}`);
  return name;
}

function fileDigest(path: string): string {
  const hash = createHash("sha256");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  const fd = openSync(path, "r");
  try {
    let length = readSync(fd, buffer, 0, buffer.length, null);
    while (length > 0) {
      hash.update(buffer.subarray(0, length));
      length = readSync(fd, buffer, 0, buffer.length, null);
    }
    return hash.digest("hex");
  } finally {
    closeSync(fd);
  }
}

function verify(path: string, size: number, digest: string): void {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size !== size || fileDigest(path) !== digest)
    throw new Error(`Invalid SHA256 or size: ${path}`);
}

function destinationPath(root: string, name: string): string {
  safeName(name);
  if (!name.startsWith("patches-workspace/"))
    throw new Error(`Asset outside patch workspace: ${name}`);
  let destination = root;
  for (const part of name.split("/")) {
    destination = join(destination, part);
    try {
      if (lstatSync(destination).isSymbolicLink())
        throw new Error(`Symlink build destination refused: ${name}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return destination;
}

function nonnegative(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function hydrate(
  root: string,
  specification: BuildInputs,
  prefix = "",
  download: (key: string, destination: string) => void = (key, destination) => {
    execFileSync(
      "curl",
      [
        "--fail",
        "--silent",
        "--show-error",
        "--location",
        "--retry",
        "3",
        "--max-time",
        "300",
        "--output",
        destination,
        `${origin}/${key}`,
      ],
      { stdio: "inherit" }
    );
  },
  verifyExisting = true
): void {
  if (specification.schema_version !== 2) throw new Error("Unsupported build-input schema");
  root = resolve(root);
  const temporaryDirectory = mkdtempSync(join(tmpdir(), "kitor-r2-inputs-"));
  const downloaded = new Set<string>();
  const destinations = new Set<string>();
  try {
    for (const entry of specification.assets) {
      if (prefix && !entry.destination.startsWith(prefix)) continue;
      const destination = destinationPath(root, entry.destination);
      if (destinations.has(entry.destination.toLowerCase()))
        throw new Error(`Duplicate build input: ${entry.destination}`);
      destinations.add(entry.destination.toLowerCase());
      if (
        !digestPattern.test(entry.sha256) ||
        !nonnegative(entry.size) ||
        typeof entry.executable !== "boolean"
      )
        throw new Error(`Invalid asset metadata: ${entry.destination}`);
      let total = 0;
      for (const segment of entry.segments) {
        const bundle = specification.bundles[segment.bundle];
        if (
          !digestPattern.test(segment.bundle) ||
          !bundle ||
          bundle.key !== `patch-build-inputs/v2/${segment.bundle}.bin` ||
          !nonnegative(bundle.size) ||
          !nonnegative(segment.offset) ||
          !nonnegative(segment.size) ||
          segment.offset + segment.size > bundle.size
        )
          throw new Error(`Invalid bundle segment: ${entry.destination}`);
        total += segment.size;
      }
      if (total !== entry.size) throw new Error(`Invalid segment length: ${entry.destination}`);
      if (existsSync(destination)) {
        if (verifyExisting) verify(destination, entry.size, entry.sha256);
        continue;
      }
      mkdirSync(dirname(destination), { recursive: true });
      const staging = mkdtempSync(join(dirname(destination), ".hydrate-"));
      const staged = join(staging, "asset");
      try {
        const output = openSync(staged, "wx");
        try {
          const buffer = Buffer.allocUnsafe(1024 * 1024);
          for (const segment of entry.segments) {
            const bundle = specification.bundles[segment.bundle];
            const bundlePath = join(temporaryDirectory, segment.bundle);
            if (!downloaded.has(segment.bundle)) {
              download(bundle.key, bundlePath);
              verify(bundlePath, bundle.size, segment.bundle);
              downloaded.add(segment.bundle);
              console.log(`Verified R2 bundle ${segment.bundle}`);
            }
            const input = openSync(bundlePath, "r");
            try {
              let offset = segment.offset;
              const end = offset + segment.size;
              while (offset < end) {
                const length = readSync(
                  input,
                  buffer,
                  0,
                  Math.min(buffer.length, end - offset),
                  offset
                );
                if (length === 0) throw new Error("Unexpected end of bundle");
                let written = 0;
                while (written < length)
                  written += writeSync(output, buffer, written, length - written);
                offset += length;
              }
            } finally {
              closeSync(input);
            }
          }
        } finally {
          closeSync(output);
        }
        verify(staged, entry.size, entry.sha256);
        if (entry.executable) chmodSync(staged, 0o755);
        renameSync(staged, destination);
      } finally {
        rmSync(staging, { recursive: true, force: true });
      }
    }
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

const hydrated = new Set<string>();

function hydrateManifestInputs(manifestPath?: string, verifyExisting = true): void {
  const prefix = manifestPath
    ? `${relative(repositoryRoot, resolve(dirname(manifestPath)))
        .split(sep)
        .join("/")}/`
    : "";
  if (prefix && !prefix.startsWith("patches-workspace/")) return;
  if (verifyExisting && (hydrated.has("") || hydrated.has(prefix))) return;
  const specification: BuildInputs = JSON.parse(
    readFileSync(join(repositoryRoot, "kitor/tools/patch-build-inputs.json"), "utf8")
  );
  hydrate(repositoryRoot, specification, prefix, undefined, verifyExisting);
  if (verifyExisting) hydrated.add(prefix);
}

export function hydratePatchInputs(manifestPath?: string): void {
  hydrateManifestInputs(manifestPath);
}

/** Source generators can modify old outputs before registering a new revision. */
export function hydrateSourceInputs(...manifests: URL[]): void {
  for (const manifest of manifests) hydrateManifestInputs(fileURLToPath(manifest), false);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--manifest"))
    throw new Error("Usage: hydrate_patch_inputs.ts [--manifest path/to/patch.json]");
  hydratePatchInputs(args[1]);
}
