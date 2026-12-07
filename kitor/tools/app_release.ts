/** Assemble signed app releases and promote their updater manifest. */
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const REPO = "yhaggai/kitor";
export const PLATFORMS = {
  "darwin-aarch64": ["aarch64-apple-darwin", "macos", ".app.tar.gz"],
  "darwin-x86_64": ["x86_64-apple-darwin", "macos", ".app.tar.gz"],
  "windows-x86_64": ["x86_64-pc-windows-msvc", "nsis", "-setup.exe"],
} as const;
export type Platform = keyof typeof PLATFORMS;
type Asset = { name: string; size: number; browser_download_url: string };
export type Release = {
  id: number;
  tag_name: string;
  prerelease: boolean;
  draft: boolean;
  assets: Asset[];
  body?: string;
  published_at?: string;
  target_commitish?: string;
};

export function versionTuple(value: string): number[] {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u.test(value)) {
    throw new Error("App releases require a stable X.Y.Z version");
  }
  return value.split(".").map(Number);
}

export function configuredVersion(root = ROOT): string {
  const config = JSON.parse(readFileSync(join(root, "kitor/src-tauri/tauri.conf.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(join(root, "kitor/package.json"), "utf8"));
  // Only the package section is needed; avoid a TOML parser dependency for release validation.
  const cargo = readFileSync(join(root, "kitor/src-tauri/Cargo.toml"), "utf8");
  const packageSection = cargo.split(/^\[package\]\s*$/mu)[1]?.split(/^\[/mu)[0];
  const cargoVersion = packageSection?.match(/^version\s*=\s*"([^"]+)"/mu)?.[1];
  versionTuple(config.version);
  if (pkg.version !== config.version || cargoVersion !== config.version) {
    throw new Error("Set the same version in tauri.conf.json, Cargo.toml, and package.json");
  }
  return config.version;
}

function gh(...args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8" }).trim();
}
function api(path: string): Release {
  return JSON.parse(gh("api", `repos/${REPO}/${path}`));
}
function releases(): Release[][] {
  return JSON.parse(gh("api", `repos/${REPO}/releases`, "--paginate", "--slurp"));
}
export function release(tag: string): Release {
  const matches = releases()
    .flat()
    .filter((item) => item.tag_name === tag);
  if (matches.length !== 1)
    throw new Error(`Expected one accessible release for ${tag}, found ${matches.length}`);
  return api(`releases/${matches[0].id}`);
}
export function filename(version: string, platform: Platform): string {
  return `kitor-${version}-${platform}${PLATFORMS[platform][2]}`;
}
export function assetMap(data: Release): Map<string, Asset> {
  const assets = new Map(data.assets.map((asset) => [asset.name, asset]));
  if (assets.size !== data.assets.length) throw new Error("Duplicate release asset names");
  return assets;
}
export function manifestFor(data: Release, signatures: Record<string, string>) {
  const version = data.tag_name.replace(/^app-v/u, "");
  versionTuple(version);
  if (data.tag_name !== `app-v${version}` || data.prerelease)
    throw new Error("Expected a stable app release");
  const assets = assetMap(data);
  const platforms: Record<string, { url: string; signature: string }> = {};
  for (const platform of Object.keys(PLATFORMS) as Platform[]) {
    const name = filename(version, platform);
    const asset = assets.get(name);
    const signature = signatures[`${name}.sig`]?.trim();
    if (!asset || !signature || asset.size <= 0)
      throw new Error(`Missing update content or signature: ${name}`);
    const expected = `https://github.com/${REPO}/releases/download/app-v${version}/${name}`;
    const draftPrefix = `https://github.com/${REPO}/releases/download/`;
    const draftPath = asset.browser_download_url.startsWith(draftPrefix)
      ? asset.browser_download_url.slice(draftPrefix.length)
      : "";
    const draftUrl =
      data.draft &&
      draftPath.endsWith(`/${name}`) &&
      /^untagged-[A-Za-z0-9]+$/u.test(draftPath.slice(0, -name.length - 1));
    if (asset.browser_download_url !== expected && !draftUrl)
      throw new Error("Unexpected app update download URL");
    platforms[platform] = { url: expected, signature };
  }
  return {
    version,
    notes: data.body || "",
    platforms,
    ...(data.published_at ? { pub_date: data.published_at } : {}),
  };
}
function temporary<T>(callback: (directory: string) => T): T {
  const directory = mkdtempSync(join(tmpdir(), "kitor-release-"));
  try {
    return callback(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
function fetchSignatures(tag: string, directory: string): Record<string, string> {
  gh("release", "download", tag, "--repo", REPO, "--pattern", "*.sig", "--dir", directory);
  return Object.fromEntries(
    readdirSync(directory)
      .filter((name) => name.endsWith(".sig"))
      .map((name) => [name, readFileSync(join(directory, name), "utf8")])
  );
}
function uploadManifest(
  tag: string,
  manifest: ReturnType<typeof manifestFor>,
  directory: string
): void {
  const path = join(directory, "latest.json");
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  gh("release", "upload", tag, path, "--repo", REPO, "--clobber");
}
function prepare(): void {
  const version = configuredVersion();
  const tag = `app-v${version}`;
  if (
    releases()
      .flat()
      .some((item) => item.tag_name === tag)
  )
    throw new Error(`Release ${tag} already exists`);
  const sha = process.env.GITHUB_SHA;
  const output = process.env.GITHUB_OUTPUT;
  if (!sha || !output) throw new Error("GITHUB_SHA and GITHUB_OUTPUT are required");
  gh(
    "release",
    "create",
    tag,
    "--repo",
    REPO,
    "--target",
    sha,
    "--draft",
    "--title",
    `Kitor ${version}`,
    "--notes",
    "Release build in progress. Do not publish until the release workflow succeeds."
  );
  appendFileSync(output, `tag=${tag}\n`);
}
function upload(platform: Platform): void {
  const version = configuredVersion();
  const tag = `app-v${version}`;
  if (!release(tag).draft) throw new Error("Only draft releases can receive build artifacts");
  const [target, bundle, extension] = PLATFORMS[platform];
  const folder = join(ROOT, "kitor/src-tauri/target", target, "release/bundle");
  const candidates = readdirSync(join(folder, bundle)).filter((name) => name.endsWith(extension));
  if (candidates.length !== 1) throw new Error(`Expected one updater artifact for ${platform}`);
  temporary((dir) => {
    const artifact = join(dir, filename(version, platform));
    copyFileSync(join(folder, bundle, candidates[0]), artifact);
    copyFileSync(join(folder, bundle, `${candidates[0]}.sig`), `${artifact}.sig`);
    if (platform.startsWith("darwin-")) {
      const images = readdirSync(join(folder, "dmg")).filter((name) => name.endsWith(".dmg"));
      if (images.length !== 1) throw new Error("Expected one Mac installer");
      copyFileSync(join(folder, "dmg", images[0]), join(dir, `kitor-${version}-${platform}.dmg`));
    }
    gh(
      "release",
      "upload",
      tag,
      ...readdirSync(dir).map((name) => join(dir, name)),
      "--repo",
      REPO,
      "--clobber"
    );
  });
}
function finalize(): void {
  const tag = `app-v${configuredVersion()}`;
  const data = release(tag);
  if (!data.draft) throw new Error("Only finalize a draft release");
  temporary((dir) => uploadManifest(tag, manifestFor(data, fetchSignatures(tag, dir)), dir));
  gh(
    "release",
    "edit",
    tag,
    "--repo",
    REPO,
    "--notes",
    "Installers and signed updates are ready for macOS (Apple Silicon and Intel) and Windows (x64).\n\n" +
      "Replace this paragraph with the changes in this version and keep the policy link below. " +
      "Publishing this release updates Kitor's stable app-update feed.\n\n" +
      `[Code signing policy](https://github.com/${REPO}/blob/v1/CODE_SIGNING_POLICY.md)`
  );
}
function publishFeed(tag: string): void {
  if (!/^app-v\d+\.\d+\.\d+$/u.test(tag)) throw new Error("Not an app release tag");
  const data = release(tag);
  if (data.draft || data.prerelease)
    throw new Error("Only published stable app releases can update the feed");
  const feed = releases()
    .flat()
    .find((item) => item.tag_name === "app-updates");
  temporary((dir) => {
    const manifest = manifestFor(data, fetchSignatures(tag, dir));
    if (feed && assetMap(feed).has("latest.json")) {
      const previous = join(dir, "previous");
      mkdirSync(previous);
      gh(
        "release",
        "download",
        "app-updates",
        "--repo",
        REPO,
        "--pattern",
        "latest.json",
        "--dir",
        previous
      );
      const old = JSON.parse(readFileSync(join(previous, "latest.json"), "utf8"));
      const a = versionTuple(old.version),
        b = versionTuple(manifest.version);
      const firstDifference = a.findIndex((value, index) => value !== b[index]);
      if (firstDifference >= 0 && a[firstDifference] > b[firstDifference]) {
        throw new Error("Refusing to move the stable feed to an older version");
      }
    } else if (!feed) {
      if (!process.env.GITHUB_SHA) throw new Error("GITHUB_SHA is required");
      gh(
        "release",
        "create",
        "app-updates",
        "--repo",
        REPO,
        "--target",
        process.env.GITHUB_SHA,
        "--prerelease",
        "--title",
        "Kitor app update feed",
        "--notes",
        "Stable app update metadata. Installers are attached to versioned app-v releases."
      );
    }
    uploadManifest("app-updates", manifest, dir);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === "validate") console.log(configuredVersion());
  else if (command === "prepare") prepare();
  else if (command === "upload") {
    const value = process.argv[process.argv.indexOf("--platform") + 1];
    if (!(value in PLATFORMS)) throw new Error("--platform is required");
    upload(value as Platform);
  } else if (command === "finalize") finalize();
  else if (command === "publish-feed") {
    const value = process.argv[process.argv.indexOf("--tag") + 1];
    if (!value) throw new Error("--tag is required");
    publishFeed(value);
  } else throw new Error("Expected validate, prepare, upload, finalize, or publish-feed");
}
