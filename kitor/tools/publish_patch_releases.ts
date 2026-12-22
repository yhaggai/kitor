/** Publish immutable reviewed packages referenced by the signed game catalog. */
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAll, compatibilityDownloads, digest } from "./build_download_packages";
import { build, requirePackage } from "./build_patch_packages";

// biome-ignore lint/suspicious/noExplicitAny: GitHub responses and manifests are validated at their use sites.
type Json = any;
type Gh = (...args: string[]) => string;
const gh: Gh = (...args) => execFileSync("gh", args, { encoding: "utf8" });
function ghInput(input: Json, ...args: string[]): string {
  const result = spawnSync("gh", args, { input: JSON.stringify(input), encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return result.stdout;
}
function optionalApi(endpoint: string): Json | null {
  const result = spawnSync("gh", ["api", endpoint], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (result.stderr.includes("(HTTP 404)")) return null;
    throw new Error(result.stderr.trim());
  }
  return JSON.parse(result.stdout);
}
export function validateRevision(manifest: Json, previous: Json | null): void {
  const revision = manifest.release_revision;
  requirePackage(
    Number.isSafeInteger(revision) && revision > 0,
    "Published patches need a positive release_revision"
  );
  for (const key of ["scummvm_id", "language", "version", "filename"])
    requirePackage(
      typeof manifest[key] === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9_.-]{0,159}$/u.test(manifest[key]),
      `Invalid release ${key}`
    );
  requirePackage(manifest.filename.endsWith(".zip"), "Release filename must end in .zip");
  if (previous) {
    requirePackage(revision >= previous.release_revision, "Release revision moved backwards");
    if (revision > previous.release_revision)
      requirePackage(
        manifest.version !== previous.version,
        "A new revision needs a new immutable version"
      );
    else
      requirePackage(
        manifest.version === previous.version,
        "Version changed without a revision bump"
      );
  }
}
export function mergeRelease(catalog: Json, release: Json): boolean {
  const old = catalog.patches.find(
    (patch: Json) => patch.scummvm_id === release.scummvm_id && patch.language === release.language
  );
  validateRevision(release, old);
  if (old && release.release_revision === old.release_revision) {
    const stable = (value: Json): string =>
      JSON.stringify(value, (_key, nested) =>
        nested && typeof nested === "object" && !Array.isArray(nested)
          ? Object.fromEntries(Object.entries(nested).sort(([a], [b]) => a.localeCompare(b)))
          : nested
      );
    requirePackage(
      stable(release) === stable(old),
      "Published metadata or bytes changed; bump version and revision"
    );
    return false;
  }
  catalog.patches = catalog.patches.filter(
    (patch: Json) => patch.scummvm_id !== release.scummvm_id || patch.language !== release.language
  );
  catalog.patches.push(release);
  catalog.patches.sort(
    (a: Json, b: Json) =>
      a.scummvm_id.localeCompare(b.scummvm_id) || a.language.localeCompare(b.language)
  );
  return true;
}
function temporary<T>(callback: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "kitor-publish-"));
  try {
    return callback(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export function findRelease(
  repo: string,
  tag: string,
  api: (endpoint: string) => Json | null = optionalApi,
  command: Gh = gh
): Json | null {
  const published = api(`repos/${repo}/releases/tags/${tag}`);
  if (published) return published;
  const pages = JSON.parse(
    command("api", "--paginate", "--slurp", `repos/${repo}/releases?per_page=100`)
  );
  const matches = pages.flat().filter((item: Json) => item.tag_name === tag);
  requirePackage(
    matches.length <= 1,
    `Multiple releases found for ${tag}; resolve duplicates before publishing`
  );
  return matches[0] ?? null;
}
export function publishAsset(
  repo: string,
  commit: string,
  tag: string,
  artifact: string,
  notes: string,
  io: {
    find?: (repo: string, tag: string) => Json | null;
    command?: Gh;
    input?: (input: Json, ...args: string[]) => string;
  } = {}
): void {
  const command = io.command ?? gh;
  const input = io.input ?? ghInput;
  let release = (io.find ?? findRelease)(repo, tag);
  if (!release)
    release = JSON.parse(
      input(
        { tag_name: tag, target_commitish: commit, draft: true, name: tag, body: notes },
        "api",
        `repos/${repo}/releases`,
        "--method",
        "POST",
        "--input",
        "-"
      )
    );
  requirePackage(!release.prerelease, "Stable registry cannot reference a prerelease");
  if (release.assets.some((asset: Json) => asset.name === basename(artifact))) {
    temporary((dir) => {
      command(
        "release",
        "download",
        tag,
        "--repo",
        repo,
        "--pattern",
        basename(artifact),
        "--dir",
        dir
      );
      requirePackage(
        digest(readFileSync(join(dir, basename(artifact)))) === digest(readFileSync(artifact)),
        `Immutable release ${tag} differs; bump version and release_revision`
      );
    });
  } else {
    requirePackage(release.draft, `Published release ${tag} is incomplete; do not mutate it`);
    command("release", "upload", tag, artifact, "--repo", repo);
  }
  if (release.draft)
    input(
      { draft: false },
      "api",
      `repos/${repo}/releases/${release.id}`,
      "--method",
      "PATCH",
      "--input",
      "-"
    );
  const published = JSON.parse(command("api", `repos/${repo}/releases/${release.id}`));
  requirePackage(
    !published.draft &&
      published.assets.some(
        (asset: Json) => asset.name === basename(artifact) && asset.size === statSync(artifact).size
      ),
    "Release publication failed"
  );
}

export function main(): void {
  const repo = process.env.GITHUB_REPOSITORY;
  requirePackage(repo === "yhaggai/kitor", "Publisher is configured for yhaggai/kitor");
  const commit = process.env.PATCH_SOURCE_SHA;
  requirePackage(
    typeof commit === "string" && /^[0-9a-f]{40}$/u.test(commit),
    "Exact validated source commit required"
  );
  const destination = JSON.parse(gh("api", `repos/${repo}`));
  requirePackage(
    !destination.private,
    "Public update distribution starts when yhaggai/kitor is made public"
  );
  const singlePlatformReleases: Json[] = [];
  temporary((dir) => {
    for (const [artifact, metadata] of compatibilityDownloads(dir)) {
      const tag = metadata.download_url.split("/download/")[1].split("/")[0];
      publishAsset(
        repo,
        commit,
        tag,
        artifact,
        `Hash-pinned Owlboy Steam compatibility package.\nSource: ${repo}@${commit}`
      );
    }
    for (const [artifact, game, metadata] of buildAll(dir)) {
      if (metadata.publish === false) continue;
      if (game.scummvm_id === "truberbrook") {
        const {
          language,
          version,
          release_revision,
          download_url,
          filename,
          checksum,
          file_size,
          author,
          description,
        } = metadata;
        singlePlatformReleases.push({
          scummvm_id: game.scummvm_id,
          language,
          version,
          release_revision,
          download_url,
          filename,
          checksum,
          file_size,
          author,
          description,
          platforms: ["osx"],
        });
      }
      const tag = metadata.download_url.split("/download/")[1].split("/")[0];
      publishAsset(
        repo,
        commit,
        tag,
        artifact,
        `${metadata.description}\n\nOn-demand package; platform support and validation status are unchanged.\nSource: ${repo}@${commit}`
      );
    }
  });
  const catalog = JSON.parse(readFileSync("registry.json", "utf8"));
  requirePackage(catalog.schema_version === 1, "Unsupported legacy registry schema");
  const registry = JSON.parse(readFileSync("kitor/patches/registry.json", "utf8"));
  const root = "patches-workspace";
  for (const folder of readdirSync(root)
    .flatMap((game) => {
      const path = join(root, game);
      return statSync(path).isDirectory()
        ? readdirSync(path).map((language) => join(path, language))
        : [];
    })
    .sort()) {
    const path = join(folder, "patch.json");
    const provenancePath = join(folder, "provenance.json");
    if (
      !existsSync(path) ||
      !existsSync(provenancePath) ||
      JSON.parse(readFileSync(provenancePath, "utf8")).release_ready !== true
    )
      continue;
    const manifest = JSON.parse(readFileSync(path, "utf8"));
    const old = catalog.patches.find(
      (patch: Json) =>
        patch.scummvm_id === manifest.scummvm_id && patch.language === manifest.language
    );
    const game = registry.games.find((entry: Json) => entry.scummvm_id === manifest.scummvm_id);
    const metadata = game.patches.find((entry: Json) => entry.language === manifest.language);
    if (metadata.publish === false) continue;
    validateRevision(manifest, old);
    if (metadata.version === manifest.version)
      requirePackage(
        (metadata.release_revision ?? 0) === manifest.release_revision,
        "Bundled registry entry must use the same release_revision as its package"
      );
    const notesPath = join(folder, "release-notes.md");
    requirePackage(existsSync(notesPath), `Missing release notes: ${notesPath}`);
    const notes = readFileSync(notesPath, "utf8").trim();
    requirePackage(!!notes, "Release notes are empty");
    temporary((dir) => {
      const [artifact] = build(path, dir, { universal: true });
      const tag = `patch-${manifest.scummvm_id}-${manifest.language}-v${manifest.version}`;
      const release = {
        scummvm_id: manifest.scummvm_id,
        language: manifest.language,
        version: manifest.version,
        release_revision: manifest.release_revision,
        download_url: `https://github.com/${repo}/releases/download/${tag}/${basename(artifact)}`,
        filename: basename(artifact),
        checksum: digest(readFileSync(artifact)),
        file_size: statSync(artifact).size,
        author: metadata.author,
        description: notes,
        platforms: ["windows", "osx"],
      };
      mergeRelease(catalog, release);
      publishAsset(repo, commit, tag, artifact, `${notes}\n\nSource: ${repo}@${commit}`);
    });
  }
}
/**
 * GitHub's workflow token cannot create a release at an older commit whose
 * workflow files differ from the default branch. Only requeue when the
 * current trusted default branch actually supersedes the validated source.
 */
export function supersedingBranch(repo: string, commit: string, command: Gh = gh): string | null {
  const { default_branch: branch } = JSON.parse(command("api", `repos/${repo}`));
  const {
    object: { sha: head },
  } = JSON.parse(command("api", `repos/${repo}/git/ref/heads/${branch}`));
  if (head === commit) return null;
  const { status } = JSON.parse(command("api", `repos/${repo}/compare/${commit}...${head}`));
  if (status !== "ahead") return null;

  const workflows = (ref: string): string =>
    JSON.stringify(
      JSON.parse(command("api", `repos/${repo}/contents/.github/workflows?ref=${ref}`))
        .map(({ name, sha }: { name: string; sha: string }) => [name, sha])
        .sort()
    );
  return workflows(commit) !== workflows(head) ? branch : null;
}

export function publishWithRecovery(
  publish: () => void,
  superseded: () => string | null
): string | null {
  const branch = superseded();
  if (branch) return branch;
  try {
    publish();
    return null;
  } catch (error) {
    // The default branch may have advanced after the initial check.
    if (error instanceof Error && error.message.includes("HTTP 403")) {
      const replacement = superseded();
      if (replacement) return replacement;
    }
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = process.env.GITHUB_REPOSITORY;
  const commit = process.env.PATCH_SOURCE_SHA;
  const output = process.env.GITHUB_OUTPUT;
  if (!output || repo !== "yhaggai/kitor" || !commit || !/^[0-9a-f]{40}$/u.test(commit)) {
    main();
  } else {
    const branch = publishWithRecovery(main, () => supersedingBranch(repo, commit));
    if (branch) {
      console.log(
        `Validated commit ${commit} was superseded by workflow changes; revalidate ${branch}.`
      );
      appendFileSync(output, `superseding_branch=${branch}\n`);
    }
  }
}
