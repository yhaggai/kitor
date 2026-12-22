/** Package formerly embedded translations without changing platform or edition plans. */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { GameId, isGameId } from "../../packages/registry/src/index";
import { requirePackage, validate } from "./build_patch_packages";
import { writeStoredZip } from "./zip_store";

// biome-ignore lint/suspicious/noExplicitAny: Catalog JSON is validated by the package builder and registry tests.
type Json = any;
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const INDEX = join(ROOT, "kitor/patches/download-packages.json");
const REGISTRY = join(ROOT, "kitor/patches/registry.json");
const COMPAT_INDEX = join(ROOT, "kitor/patches/compat-downloads.json");
const json = (path: string): Json => JSON.parse(readFileSync(path, "utf8"));
export const digest = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export function selectedPackageGames(
  scope = process.env.KITOR_PACKAGE_GAMES
): Set<GameId> | undefined {
  if (!scope || scope === "*") return undefined;
  const games = scope.split(",");
  requirePackage(games.every(isGameId), "Invalid package game scope");
  return new Set(games);
}

export function isSelectedGame(games: ReadonlySet<GameId>, id: string): boolean {
  return isGameId(id) && games.has(id);
}

export function compatibilityDownloads(
  output: string,
  games?: ReadonlySet<GameId>
): [string, Json][] {
  const results: [string, Json][] = [];
  mkdirSync(output, { recursive: true });
  for (const [identity, entry] of Object.entries(json(COMPAT_INDEX)) as [string, Json][]) {
    if (
      games &&
      !isSelectedGame(games, identity) &&
      !isSelectedGame(games, entry.source.split("/")[1])
    )
      continue;
    const source = resolve(ROOT, entry.source);
    requirePackage(source.startsWith(ROOT + sep), "Compatibility package escapes repository");
    requirePackage(
      basename(entry.filename) === entry.filename && entry.filename.endsWith(".zip"),
      "Unsafe compatibility filename"
    );
    const bytes = readFileSync(source);
    requirePackage(
      digest(bytes) === entry.checksum && bytes.length === entry.file_size,
      `Compatibility package differs: ${identity}`
    );
    const destination = join(output, entry.filename);
    copyFileSync(source, destination);
    results.push([destination, entry]);
  }
  return results;
}

export function registryText(registry: Json, previous: string): string {
  let result = `${JSON.stringify(registry, null, 2)}\n`;
  // Preserve compact arrays already present in the source registry.
  for (const match of previous.matchAll(/^(\s*)"([^"\n]+)": (\[[^\n]*\])(,?)$/gmu)) {
    const [original, indent, key, value, comma] = match;
    const expanded = JSON.stringify(JSON.parse(value), null, 2).replaceAll("\n", `\n${indent}`);
    result = result.replace(`${indent}"${key}": ${expanded}${comma}`, original);
  }
  return result;
}

export function buildDownload(
  game: Json,
  patch: Json,
  plans: Json,
  output: string
): [string, Json] {
  const assets = new Map<string, Buffer>();
  const filename = `${game.scummvm_id}-${patch.language}-${patch.version}.zip`;
  const supported = ["windows", "osx"].filter((platform) => game.platforms[platform]);
  requirePackage(
    JSON.stringify(Object.keys(plans).sort()) === JSON.stringify(supported.sort()),
    "Download platforms differ from catalog support"
  );
  for (const [platform, editions] of Object.entries(plans) as [string, Json][]) {
    const expected =
      game.scummvm_id === GameId.DayOfTheTentacle ? ["classic", "remastered"] : ["default"];
    requirePackage(
      JSON.stringify(Object.keys(editions).sort()) === JSON.stringify(expected.sort()),
      "Unexpected edition selection"
    );
    for (const [edition, source] of Object.entries(editions) as [string, string][]) {
      const { manifest, assets: files } = validate(join(ROOT, source), platform);
      requirePackage(manifest.language === patch.language, `Mismatched language: ${source}`);
      const revision = (patch.release_revision ?? 0) - (manifest.release_revision ?? 0);
      requirePackage(revision > 0, "Download revision must follow the source revision");
      requirePackage(
        `${manifest.version}-download${revision}` === patch.version,
        `Mismatched download version or revision: ${source}`
      );
      requirePackage(manifest.scummvm_id === game.scummvm_id, "Mismatched game identity");
      const patchJson = files.get("patch.json");
      requirePackage(patchJson, "Missing packaged manifest");
      const packaged = JSON.parse(patchJson.toString());
      Object.assign(packaged, {
        version: patch.version,
        release_revision: patch.release_revision,
        filename,
      });
      files.set("patch.json", Buffer.from(`${JSON.stringify(packaged, null, 2)}\n`));
      for (const [name, data] of files)
        assets.set(`_platforms/${platform}/${edition}/${name}`, data);
    }
  }
  mkdirSync(output, { recursive: true });
  const destination = join(output, filename);
  writeStoredZip(destination, assets);
  const tag = `patch-${game.scummvm_id}-${patch.language}-v${patch.version}`;
  const metadata = {
    source_type: "github",
    filename,
    download_url: `https://github.com/yhaggai/kitor/releases/download/${tag}/${filename}`,
    checksum: digest(readFileSync(destination)),
    file_size: statSync(destination).size,
    install_manifest: "patch.json",
  };
  return [destination, metadata];
}

export function buildAll(
  output: string,
  updateRegistry = false,
  games?: ReadonlySet<GameId>
): [string, Json, Json][] {
  const previous = readFileSync(REGISTRY, "utf8");
  const registry = JSON.parse(previous);
  const results: [string, Json, Json][] = [];
  for (const [identity, plans] of Object.entries(json(INDEX)) as [string, Json][]) {
    if (
      games &&
      !isSelectedGame(games, identity) &&
      !Object.values(plans).some((editions: Json) =>
        Object.values(editions).some((source) =>
          isSelectedGame(games, String(source).split("/")[1])
        )
      )
    )
      continue;
    const game = registry.games.find((entry: Json) => entry.scummvm_id === identity);
    const patch = game.patches.find((entry: Json) => entry.language === "he");
    const [artifact, metadata] = buildDownload(game, patch, plans, output);
    if (updateRegistry) {
      Object.assign(patch, metadata);
      delete game.behavior.bundled_resource;
      delete game.behavior.bundled;
    } else
      requirePackage(
        Object.entries(metadata).every(([key, value]) => patch[key] === value),
        `${identity}: download metadata is stale; run with --update-registry`
      );
    results.push([artifact, game, patch]);
  }
  if (updateRegistry) writeFileSync(REGISTRY, registryText(registry, previous));
  return results;
}

export function verifyPublished(): void {
  const identities = json(INDEX);
  const entries = json(REGISTRY)
    .games.filter((game: Json) => game.scummvm_id in identities)
    .flatMap((game: Json) =>
      game.patches
        .filter((patch: Json) => patch.publish !== false)
        .map((patch: Json) => [game.scummvm_id, patch])
    );
  entries.push(...Object.entries(json(COMPAT_INDEX)));
  for (const [identity, patch] of entries) {
    const tag = patch.download_url.split("/download/")[1].split("/")[0];
    const release = JSON.parse(
      execFileSync("gh", ["api", `repos/yhaggai/kitor/releases/tags/${tag}`], { encoding: "utf8" })
    );
    requirePackage(!release.draft && !release.prerelease, `Patch release is not published: ${tag}`);
    const dir = mkdtempSync(join(tmpdir(), "kitor-download-"));
    try {
      execFileSync("gh", [
        "release",
        "download",
        tag,
        "--repo",
        "yhaggai/kitor",
        "--pattern",
        patch.filename,
        "--dir",
        dir,
      ]);
      const artifact = readFileSync(join(dir, patch.filename));
      requirePackage(
        digest(artifact) === patch.checksum && artifact.length === patch.file_size,
        `Published package differs from catalog: ${identity}`
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const output = args.includes("--output")
    ? args[args.indexOf("--output") + 1]
    : join(ROOT, "dist/download-patches");
  if (args.includes("--verify-published")) verifyPublished();
  else {
    const games = selectedPackageGames();
    for (const [artifact] of buildAll(output, args.includes("--update-registry"), games))
      console.log(artifact);
    for (const [artifact] of compatibilityDownloads(output, games)) console.log(artifact);
  }
}
