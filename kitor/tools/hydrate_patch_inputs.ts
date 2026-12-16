/** Download only hash-pinned private build inputs. Never run upstream installers. */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export interface BuildInput {
  asset: string;
  destination: string;
  size: number;
  sha256: string;
}
export interface BuildInputs {
  schema_version: number;
  release_tag: string;
  assets: BuildInput[];
}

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
  ) {
    throw new Error(`Unsafe path: ${name}`);
  }
  return name;
}

export function verify(path: string, entry: BuildInput): void {
  if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size !== entry.size) {
    throw new Error(`Missing or wrong-size input: ${entry.asset}`);
  }
  if (createHash("sha256").update(readFileSync(path)).digest("hex") !== entry.sha256) {
    throw new Error(`SHA256 mismatch: ${entry.asset}`);
  }
}

export function hydrate(
  root: string,
  specification: BuildInputs,
  repository: string,
  download: (tag: string, repo: string, asset: string, directory: string) => void = (
    tag,
    repo,
    asset,
    directory
  ) => {
    execFileSync(
      "gh",
      ["release", "download", tag, "--repo", repo, "--pattern", asset, "--dir", directory],
      { stdio: "inherit" }
    );
  }
): void {
  if (specification.schema_version !== 1) throw new Error("Unsupported build-input schema");
  root = resolve(root);
  for (const entry of specification.assets) {
    safeName(entry.asset);
    if (basename(entry.asset) !== entry.asset) throw new Error("Asset must be a filename");
    safeName(entry.destination);
    const destination = resolve(root, entry.destination);
    if (!destination.startsWith(root + sep))
      throw new Error("Build destination escapes repository");
    let cursor = root;
    for (const part of entry.destination.split("/")) {
      cursor = join(cursor, part);
      if (existsSync(cursor) && lstatSync(cursor).isSymbolicLink())
        throw new Error("Symlink build destination refused");
    }
    if (existsSync(destination)) {
      verify(destination, entry);
      console.log(`Verified existing input: ${entry.asset}`);
      continue;
    }
    mkdirSync(dirname(destination), { recursive: true });
    const temporaryDirectory = mkdtempSync(join(tmpdir(), "kitor-build-input-"));
    try {
      download(specification.release_tag, repository, entry.asset, temporaryDirectory);
      const downloaded = join(temporaryDirectory, entry.asset);
      verify(downloaded, entry);
      const temporary = join(
        dirname(destination),
        `${basename(destination)}.${process.pid}.hydrate-tmp`
      );
      try {
        copyFileSync(downloaded, temporary);
        renameSync(temporary, destination);
      } finally {
        rmSync(temporary, { force: true });
      }
    } finally {
      rmSync(temporaryDirectory, { recursive: true, force: true });
    }
    console.log(`Hydrated verified input: ${entry.asset}`);
  }
}

export function hydrateTruberbrook(root: string) {
  const folder = "patches-workspace/truberbrook/he";
  const manifest = JSON.parse(readFileSync(join(root, folder, "patch.osx.candidate.json"), "utf8"));
  const assets = ["TruberArt.bin", "TruberHE.bin"].map((file) => {
    const source = manifest.platforms.osx.files.find(
      (item: { source: { path: string } }) => item.source.path === `payload/${file}`
    )?.source;
    if (!source || !/^[a-f0-9]{64}$/.test(source.sha256))
      throw new Error("Invalid translation digest");
    return {
      asset: `${source.sha256}.bin`,
      destination: `${folder}/payload/${file}`,
      size: file === "TruberArt.bin" ? 14264140 : 704226,
      sha256: source.sha256,
    };
  });
  hydrate(
    root,
    { schema_version: 1, release_tag: "truberbrook", assets },
    "",
    (_, __, asset, dir) => {
      execFileSync("curl", [
        "-fsS",
        "--retry",
        "2",
        "--max-time",
        "120",
        "--output",
        join(dir, asset),
        `https://assets.kitor.click/patches/truberbrook/he/${asset}`,
      ]);
    }
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tools = dirname(fileURLToPath(import.meta.url));
  hydrateTruberbrook(resolve(tools, "../.."));
  const index = process.argv.indexOf("--repo");
  const repository =
    index < 0 ? (process.env.GITHUB_REPOSITORY ?? "yhaggai/kitor") : process.argv[index + 1];
  hydrate(
    resolve(tools, "../.."),
    JSON.parse(readFileSync(join(tools, "patch-build-inputs.json"), "utf8")),
    repository
  );
}
