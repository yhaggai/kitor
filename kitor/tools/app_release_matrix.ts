/** Select app release builds, validating safe recovery of a partial draft. */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assetMap, configuredVersion, filename, type Release, release } from "./app_release";

const builds = [
  {
    os: "macos-latest",
    target: "aarch64-apple-darwin",
    platform: "darwin-aarch64",
    bundles: "app,dmg",
  },
  {
    os: "macos-latest",
    target: "x86_64-apple-darwin",
    platform: "darwin-x86_64",
    bundles: "app,dmg",
  },
  {
    os: "windows-latest",
    target: "x86_64-pc-windows-msvc",
    platform: "windows-x86_64",
    bundles: "nsis",
  },
] as const;

export function selectBuilds(
  resume: boolean,
  verifyMacos: boolean,
  draft?: Release,
  changes: string[] = []
) {
  if (!resume) return [...builds];
  if (verifyMacos) throw new Error("Draft recovery cannot run in verification-only mode");
  if (!draft?.draft || draft.prerelease || !/^[0-9a-f]{40}$/u.test(draft.target_commitish ?? ""))
    throw new Error("Recovery requires an unpublished stable draft with an exact source SHA");
  if (changes.some((path) => path !== ".github/workflows/release-app.yml"))
    throw new Error("App sources changed since the draft; do not mix platform builds");
  const version = draft.tag_name.replace(/^app-v/u, "");
  const assets = assetMap(draft);
  for (const platform of ["darwin-aarch64", "darwin-x86_64"] as const) {
    const name = filename(version, platform);
    for (const required of [name, `${name}.sig`, name.replace(".app.tar.gz", ".dmg")]) {
      if (!assets.has(required) || (assets.get(required)?.size ?? 0) <= 0)
        throw new Error("Recovery requires both completed Mac platform uploads");
    }
  }
  return [builds[2]];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resume = process.env.RESUME_WINDOWS === "true";
  const verify = process.env.VERIFY_MACOS === "true";
  let draft: Release | undefined;
  let changes: string[] = [];
  if (resume) {
    draft = release(`app-v${configuredVersion()}`);
    const source = draft.target_commitish;
    if (!source || !/^[0-9a-f]{40}$/u.test(source))
      throw new Error("Recovery requires an exact source SHA");
    execFileSync("git", ["fetch", "--depth=1", "origin", source]);
    changes = execFileSync("git", ["diff", "--name-only", source, "HEAD"], { encoding: "utf8" })
      .trim()
      .split("\n")
      .filter(Boolean);
  }
  if (!process.env.GITHUB_OUTPUT) throw new Error("GITHUB_OUTPUT is required");
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `matrix=${JSON.stringify({ include: selectBuilds(resume, verify, draft, changes) })}\n`
  );
}
