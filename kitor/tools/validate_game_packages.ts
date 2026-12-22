/** Build and validate the game packages selected by PR classification. */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GameId, Platform } from "../../packages/registry/src/index";
import {
  buildAll,
  compatibilityDownloads,
  digest,
  isSelectedGame,
  ROOT,
  selectedPackageGames,
} from "./build_download_packages";
import { build, requirePackage } from "./build_patch_packages";
import { hydratePatchInputs } from "./hydrate_patch_inputs";

const manifestTypes = [
  { pattern: "*/*/patch.json", output: "dist/patches", options: {} },
  {
    pattern: "*/he/patch.remastered-source.json",
    output: "dist/patches",
    options: { universal: true },
  },
  {
    pattern: "*/he/patch.windows.candidate.json",
    output: "dist/candidates",
    options: { platform: Platform.Windows },
  },
  {
    pattern: "*/he/patch.osx.candidate.json",
    output: "dist/candidates",
    options: { platform: Platform.MacOS },
  },
];

export function packageBuildPlan(workspace: string, games?: ReadonlySet<GameId>) {
  return manifestTypes.flatMap(({ pattern, output, options }) =>
    [...new Bun.Glob(pattern).scanSync({ cwd: workspace, onlyFiles: true })]
      .sort()
      .filter((path) => !games || isSelectedGame(games, path.replaceAll("\\", "/").split("/")[0]))
      .map((path) => ({ manifest: join(workspace, path), output, options }))
  );
}

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { cwd: ROOT, stdio: "inherit" });

function prepareSelectedGames(games: ReadonlySet<GameId>) {
  for (const game of [...games].sort()) {
    const root = join(ROOT, "patches-workspace", game);
    if (existsSync(root) && statSync(root).isDirectory()) {
      hydratePatchInputs(join(root, "patch.json"));
    }
  }
  if (games.has(GameId.Moomin)) {
    run("python", ["-m", "unittest", "discover", "-s", "kitor/tools", "-p", "test_moomin_*.py"]);
    run("bun", ["test", "kitor/tools/moomin_package.test.ts"]);
  }
  if (games.has(GameId.Undertale)) {
    run("python", [
      "-m",
      "unittest",
      "discover",
      "-s",
      "kitor/tools",
      "-p",
      "test_undertale_options.py",
    ]);
  }
}

function rebuildLongestJourney() {
  run("python", [
    `patches-workspace/${GameId.TheLongestJourney}/he/build_steam.py`,
    "--output",
    "dist/patches",
  ]);
  const registry = JSON.parse(readFileSync(join(ROOT, "kitor/patches/registry.json"), "utf8")) as {
    games: {
      scummvm_id: string;
      patches: { version: string; filename: string; checksum: string; file_size: number }[];
    }[];
  };
  const patch = registry.games
    .find((game) => game.scummvm_id === GameId.TheLongestJourney)
    ?.patches.find((entry) => entry.version === "catalog-20261025-steam1");
  requirePackage(patch, "Missing Steam-specific Longest Journey registry patch");
  const archive = join(ROOT, "dist/patches", patch.filename);
  const bytes = readFileSync(archive);
  requirePackage(
    digest(bytes) === patch.checksum && bytes.length === patch.file_size,
    "Steam patch archive does not match the registry"
  );
}

function validateGamePackages(games = selectedPackageGames()) {
  if (games) prepareSelectedGames(games);
  const workspace = join(ROOT, "patches-workspace");
  const plan = packageBuildPlan(workspace, games);
  requirePackage(games || plan.length > 0, "No installable manifests found");
  for (const { manifest, output, options } of plan) {
    for (const artifact of build(manifest, join(ROOT, output), options)) console.log(artifact);
  }
  if (!games || games.has(GameId.TheLongestJourney)) rebuildLongestJourney();
  const downloads = join(ROOT, "dist/download-patches");
  for (const [artifact] of buildAll(downloads, false, games)) console.log(artifact);
  for (const [artifact] of compatibilityDownloads(downloads, games)) console.log(artifact);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  validateGamePackages();
}
