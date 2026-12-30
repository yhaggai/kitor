/** Route PR checks using the same shallow comparison as translation validation. */

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { GameId, isGameId } from "../../packages/registry/src/index";
import { parseJson, translationOnly } from "./check_translation_pr";

const INSTALLERS_PATHS = [
  ".github/workflows/classify-translation-pr.yml",
  "kitor/tools/check_translation_pr.ts",
  "kitor/src/**",
  "kitor/src-tauri/**",
  "kitor/native-steam/**",
  "kitor/public/**",
  "packages/ui/**",
  "packages/registry/**",
  // Downloadable patch data and catalog release metadata are validated by
  // package CI. Keep the trusted Windows decoder and app-specific tables.
  "kitor/patches/bundled-assets.json",
  "kitor/patches/compat-downloads.json",
  "kitor/patches/package-compatibility.json",
  `patches-workspace/${GameId.PajamaSam}/he/payload/xdelta3.exe`,
  "kitor/tests/**",
  "kitor/tools/app_release.ts",
  "kitor/tools/app_release.test.ts",
  "kitor/tools/app_release_matrix.ts",
  "kitor/tools/app_release_matrix.test.ts",
  "kitor/package.json",
  "kitor/index.html",
  "kitor/postcss.config.js",
  "kitor/tailwind.config.js",
  "kitor/tsconfig*.json",
  "kitor/vite.config.ts",
  "package.json",
  "bun.lock",
  ".github/workflows/build-installers.yml",
  ".github/workflows/release-app.yml",
  "kitor/tools/check_pr_scope.ts",
  "kitor/tools/check_pr_scope.test.ts",
];

const PACKAGES_PATHS = [
  ".github/workflows/classify-translation-pr.yml",
  "kitor/tools/check_translation_pr.ts",
  "patches-workspace/**",
  "kitor/tools/**",
  "packages/registry/**",
  "kitor/src-tauri/**",
  "kitor/patches/**",
  ".github/workflows/validate-patch-packages.yml",
  ".github/workflows/deploy-patches.yml",
  "kitor/tools/check_pr_scope.ts",
  "kitor/tools/check_pr_scope.test.ts",
  "package.json",
  "bun.lock",
];

export const PATCH_INPUTS = "kitor/tools/patch-build-inputs.json";
export const WINDOWS_DECODER = `patches-workspace/${GameId.PajamaSam}/he/payload/xdelta3.exe`;
export const REGISTRY = "kitor/patches/registry.json";
export const DOWNLOAD_INDEX = "kitor/patches/download-packages.json";

type Entry = Record<string, unknown>;
type R2Asset = Entry & { destination: string; sha256: string };
type R2Manifest = { assets: R2Asset[] };
type Registry = Entry & { games: (Entry & { scummvm_id: string })[] };
type DownloadIndex = Record<string, Record<string, Record<string, string>>>;
type ReadRevision = (revision: string, path: string) => string;

export function pathsMatch(paths: string[], patterns: string[]): boolean {
  // These filters use only * (one path component) and ** (any depth).
  const expressions = patterns.map(
    (pattern) =>
      new RegExp(
        "^" +
          pattern
            .split(/(\*\*|\*)/u)
            .map((part) =>
              part === "**"
                ? ".*"
                : part === "*"
                  ? "[^/]*"
                  : part.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")
            )
            .join("") +
          "$",
        "u"
      )
  );
  return paths.some((path) => expressions.some((expression) => expression.test(path)));
}

function changedEntries<T>(before: Record<string, T>, after: Record<string, T>): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => !isDeepStrictEqual(before[key], after[key])
  );
}

function decoderChanged(before: R2Manifest, after: R2Manifest): boolean {
  return (
    before.assets.find((asset) => asset.destination === WINDOWS_DECODER)?.sha256 !==
    after.assets.find((asset) => asset.destination === WINDOWS_DECODER)?.sha256
  );
}

type Changes = {
  paths: string[];
  translationOnly: boolean;
  readRevision: ReadRevision;
  base: string;
};

export function classify({ paths, translationOnly: only, readRevision, base }: Changes) {
  const games = new Set<string>();
  let allGames = false;
  let decoder = false;
  for (const path of paths) {
    if (path.startsWith("patches-workspace/")) {
      const parts = path.split("/");
      if (parts.length < 3 || path === WINDOWS_DECODER) allGames = true;
      else games.add(parts[1]);
    } else if (path === PATCH_INPUTS) {
      const before = parseJson(readRevision(base, path)) as R2Manifest;
      const after = parseJson(readRevision("HEAD", path)) as R2Manifest;
      decoder = decoderChanged(before, after);
      const oldAssets = Object.fromEntries(
        before.assets.map((asset) => [asset.destination, asset])
      );
      const newAssets = Object.fromEntries(after.assets.map((asset) => [asset.destination, asset]));
      for (const destination of changedEntries(oldAssets, newAssets)) {
        if (destination === WINDOWS_DECODER || !destination.startsWith("patches-workspace/")) {
          allGames = true;
        } else games.add(destination.split("/")[1]);
      }
    } else if (path === REGISTRY) {
      const { games: before, ...oldMetadata } = parseJson(readRevision(base, path)) as Registry;
      const { games: after, ...newMetadata } = parseJson(readRevision("HEAD", path)) as Registry;
      if (!isDeepStrictEqual(oldMetadata, newMetadata)) allGames = true;
      const oldGames = Object.fromEntries(before.map((game) => [game.scummvm_id, game]));
      const newGames = Object.fromEntries(after.map((game) => [game.scummvm_id, game]));
      for (const game of changedEntries(oldGames, newGames)) games.add(game);
    } else if (path === DOWNLOAD_INDEX) {
      const before = parseJson(readRevision(base, path)) as DownloadIndex;
      const after = parseJson(readRevision("HEAD", path)) as DownloadIndex;
      for (const identity of changedEntries(before, after)) {
        games.add(identity);
        for (const plans of [before[identity], after[identity]]) {
          for (const editions of Object.values(plans ?? {})) {
            for (const source of Object.values(editions)) {
              if (!source.startsWith("patches-workspace/")) allGames = true;
              else games.add(source.split("/")[1]);
            }
          }
        }
      }
    } else if (pathsMatch([path], PACKAGES_PATHS)) allGames = true;
  }

  return {
    translation_only: only,
    installers: pathsMatch(paths, INSTALLERS_PATHS) || decoder,
    packages: pathsMatch(paths, PACKAGES_PATHS),
    workflow_or_docs_only:
      paths.length > 0 &&
      paths.every(
        (path) =>
          path.endsWith(".md") || (path.startsWith(".github/workflows/") && /\.ya?ml$/u.test(path))
      ),
    package_games:
      allGames || ![...games].every(isGameId) ? "*" : [...games].sort().join(",") || "*",
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = process.argv[2];
  if (!base) throw new Error("Usage: bun check_pr_scope.ts <base>");
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const paths = git("diff", "--name-only", "--no-renames", "-z", base, "HEAD")
    .split("\0")
    .slice(0, -1);
  const result = classify({
    paths,
    translationOnly: translationOnly(base),
    readRevision: (revision, path) => git("show", `${revision}:${path}`),
    base,
  });
  for (const [name, enabled] of Object.entries(result)) console.log(`${name}=${enabled}`);
}
