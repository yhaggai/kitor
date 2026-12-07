/** Index reviewed owned catalog entries without enabling unverified installs. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ENTRIES = new Map<number, string>([
  [1, "simon1-25th"],
  [4, "monkey-se"],
  [5, "monkey2-se"],
  [16, "pq1"],
  [17, "sq1sci"],
  [18, "sq3"],
  [19, "torin"],
  [22, "stanley-parable"],
  [27, "kyra1-cd"],
  [36, "tesla-effect"],
  [39, "she-sees-red"],
  [68, "spyfox"],
  [69, "pajama"],
  [72, "sq5"],
  [75, "ethan-carter"],
  [76, "toonstruck"],
  [77, "life-is-strange"],
  [87, "portal2"],
  [90, "gob2"],
  [97, "shivah"],
  [99, "journey-down1"],
  [107, "tlj"],
  [112, "sky"],
  [121, "kathy-rain-dc"],
  [130, "sq2"],
  [136, "sq1"],
  [160, "drifter"],
  [164, "gemini-rue"],
]);
const labels: Record<string, string> = {
  dual_platform_bundled_gameplay_unverified: "Bundled Windows + macOS; gameplay unverified",
  packaged_unverified: "Windows + macOS packages; gameplay unverified",
  staged_windows_payload_awaiting_compatibility_validation: "Windows candidate; macOS pending",
  experimental_windows_payload_requires_gameplay: "Experimental Windows candidate; macOS pending",
  no_patch_required: "Hebrew built in; no external patch",
  blocked: "Owned edition incompatible with catalog patch",
};
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

export function generate(root = ROOT): { catalog: string; readme: string } {
  const workspace = join(root, "patches-workspace");
  const rows = [];
  for (const [index, game] of ENTRIES) {
    const folder = join(workspace, game, "he");
    const provenance = join(folder, "provenance.json");
    const data = readJson(provenance);
    if (data.catalog_index !== index) throw new Error(`Catalog ID mismatch: ${provenance}`);
    const manifests = [
      join(folder, "patch.json"),
      join(folder, "patch.windows.candidate.json"),
    ].filter(existsSync);
    if (manifests.length > 1) throw new Error(`Ambiguous manifest: ${folder}`);
    const manifest = manifests.length ? readJson(manifests[0]) : null;
    const artifacts = [];
    if (manifest)
      for (const platform of ["windows", "osx"]) {
        const artifact = join(
          root,
          "dist",
          "patches",
          `${game}-he-${manifest.version}-${platform}.zip`
        );
        if (platform in manifest.platforms && existsSync(artifact)) {
          artifacts.push({
            platform,
            path: relative(root, artifact).split(sep).join("/"),
            size: statSync(artifact).size,
            sha256: createHash("sha256").update(readFileSync(artifact)).digest("hex"),
          });
        }
      }
    rows.push({
      catalog_index: index,
      game_id: game,
      title: data.title,
      owned_stores: data.owned_stores.map((store: string) => store.toLowerCase()),
      directory: relative(root, folder).split(sep).join("/"),
      status: data.status,
      release_ready: data.release_ready ?? false,
      manifest: manifests.length ? relative(root, manifests[0]).split(sep).join("/") : null,
      declared_platforms: manifest ? Object.keys(manifest.platforms) : [],
      artifacts,
      blockers: data.blockers ?? [],
    });
  }
  const catalog = {
    schema_version: 1,
    ownership_checked_at: "2026-10-25",
    catalog_entry_count: rows.length,
    source_catalog: "Downloads/json/all_games.json (174 entries)",
    ownership_sources: {
      steam: "yhaggai signed-in All Games page, 103 entries",
      gog: "Authenticated account library, 36 titles",
    },
    scope:
      "Owned patch packages are indexed in Kitor; new packages are published as unverified prereleases. No game installation was modified.",
    specification: "patches-workspace/specification.json",
    build_both_platforms:
      "bun kitor/tools/build_patch_packages.ts <patch.json> --output dist/patches",
    build_windows_candidate:
      "bun kitor/tools/build_patch_packages.ts <patch.windows.candidate.json> --platform windows --output dist/patches",
    verify_lifecycle: "bun kitor/tools/run_lifecycle_tests.ts --nocapture",
    entries: rows,
  };
  const lines = [
    "# Owned-game patch workspace",
    "",
    "Ownership snapshot: 25 October 2026. All 28 catalog matches are represented here.",
    "",
    "Installable packages are indexed in the Kitor registry. New packages are published as unverified prereleases; game-specific Windows/macOS gameplay validation remains outstanding. Some entries need manual selection/detection support, and modern games must be launched through Steam/GOG.",
    "",
    "## Contract",
    "",
    "Every releasable patch needs Windows and macOS artifacts, a declared file plan, source hashes, edition/dependency information, and selective install/uninstall through Kitor. Back up only affected existing files; restore those originals and remove patch-created files. Never copy or clear the entire game directory. See [specification.json](specification.json).",
    "",
    "Portable data packages use Kitor and the appropriate native game/ScummVM runtime; packaging a ZIP does not compile a new native installer. Dependencies and exceptions live in each provenance.json.",
    "",
    "## Inventory",
    "",
    "| # | Game | Owned on | Status |",
    "|---|---|---|---|",
  ];
  for (const row of rows) {
    const path = row.directory.replace(/^patches-workspace\//u, "");
    lines.push(
      `| ${row.catalog_index} | [${row.title}](${path}/provenance.json) | ${row.owned_stores.join(", ")} | ${labels[row.status] ?? row.status} |`
    );
  }
  lines.push(
    "",
    "## Build and verification",
    "",
    "Run from the repository root:",
    "",
    "```sh",
    "bun kitor/tools/build_patch_packages.ts patches-workspace/<game>/he/patch.json --output dist/patches",
    "bun kitor/tools/build_patch_packages.ts patches-workspace/<game>/he/patch.windows.candidate.json --platform windows --output dist/patches",
    "bun test kitor/tools/*.test.ts",
    "bun kitor/tools/run_lifecycle_tests.ts --nocapture",
    "bun kitor/tools/update_owned_patch_catalog.ts",
    "```",
    "",
    "The [machine-readable inventory](owned-catalog.json) records local artifact paths and SHA-256 hashes. The [validation record](validation.json) distinguishes fixture results from native gameplay checks.",
    "",
    "Journey Down and Portal 2 have payloads exceeding GitHub single-file limits. Those assets are excluded from Git and hydrated from private, SHA256-pinned build-input release assets. CI builds both dual-platform packages and Windows candidates.",
    "",
    "Release automation requires explicit release_ready=true in provenance.json and validated dual-platform manifests. All imported entries remain false. Raw upstream installers and ownership metadata are excluded from release ZIPs.",
    ""
  );
  return { catalog: `${JSON.stringify(catalog, null, 2)}\n`, readme: lines.join("\n") };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { catalog, readme } = generate();
  writeFileSync(join(ROOT, "patches-workspace/owned-catalog.json"), catalog);
  writeFileSync(join(ROOT, "patches-workspace/README.md"), readme);
  console.log(
    `Indexed ${ENTRIES.size} owned catalog entries: ${join(ROOT, "patches-workspace/owned-catalog.json")}`
  );
}
