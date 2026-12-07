import { describe, expect, test } from "bun:test";
import { filename, PLATFORMS, REPO, type Release } from "./app_release";
import { selectBuilds } from "./app_release_matrix";

function draft(): Release {
  const assets = Object.keys(PLATFORMS).filter(platform => platform.startsWith("darwin-"))
    .flatMap(platform => {
      const name = filename("0.2.0", platform as keyof typeof PLATFORMS);
      return [name, `${name}.sig`, name.replace(".app.tar.gz", ".dmg")].map(name =>
        ({ name, size: 42, browser_download_url: `https://github.com/${REPO}/releases/download/untagged-test/${name}` }));
    });
  return { id: 1, tag_name: "app-v0.2.0", prerelease: false, draft: true, assets,
    target_commitish: "a".repeat(40) };
}

describe("app release draft recovery", () => {
  test("selects only Windows when both Mac uploads and source SHA are verified", () => {
    expect(selectBuilds(false, false)).toHaveLength(3);
    expect(selectBuilds(true, false, draft(), [".github/workflows/release-app.yml"]).map(build => build.platform))
      .toEqual(["windows-x86_64"]);
  });
  test("refuses changed sources, incomplete Mac assets, and verification-only mode", () => {
    const data = draft();
    expect(() => selectBuilds(true, false, data, ["kitor/src/App.tsx"])).toThrow();
    data.assets.pop();
    expect(() => selectBuilds(true, false, data)).toThrow("completed Mac");
    expect(() => selectBuilds(true, true, data)).toThrow("verification-only");
  });
});
