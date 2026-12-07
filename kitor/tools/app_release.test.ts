import { describe, expect, test } from "bun:test";
import {
  configuredVersion,
  filename,
  manifestFor,
  PLATFORMS,
  REPO,
  versionTuple,
} from "./app_release";

function fixture() {
  const version = "0.2.0";
  const assets = Object.keys(PLATFORMS).map((platform) => {
    const name = filename(version, platform as keyof typeof PLATFORMS);
    return {
      name,
      size: 42,
      browser_download_url: `https://github.com/${REPO}/releases/download/app-v${version}/${name}`,
    };
  });
  return {
    data: {
      id: 1,
      tag_name: `app-v${version}`,
      prerelease: false,
      draft: false,
      assets,
      body: "Release notes",
    },
    signatures: Object.fromEntries(
      assets.map((asset) => [`${asset.name}.sig`, "signed-test-fixture"])
    ),
  };
}

describe("app release manifest", () => {
  test("validates all configured version files", () => {
    expect(configuredVersion()).toMatch(/^\d+\.\d+\.\d+$/);
  });
  test("maps each signed asset to its stable URL", () => {
    const { data, signatures } = fixture();
    const manifest = manifestFor(data, signatures);
    expect(manifest.version).toBe("0.2.0");
    expect(manifest.notes).toBe("Release notes");
    expect(Object.keys(manifest.platforms)).toEqual(Object.keys(PLATFORMS));
    for (const asset of data.assets) {
      expect(
        Object.values(manifest.platforms).some((item) => item.url === asset.browser_download_url)
      ).toBe(true);
    }
  });
  test("only draft URLs from this repository are accepted", () => {
    const { data, signatures } = fixture();
    data.draft = true;
    for (const asset of data.assets)
      asset.browser_download_url = asset.browser_download_url.replace(
        "app-v0.2.0",
        "untagged-abc123"
      );
    expect(manifestFor(data, signatures).platforms["darwin-aarch64"].url).toContain("/app-v0.2.0/");
    data.draft = false;
    expect(() => manifestFor(data, signatures)).toThrow();
    data.draft = true;
    data.assets[0].browser_download_url = "https://evil.example/fake";
    expect(() => manifestFor(data, signatures)).toThrow();
  });
  test("rejects missing signatures, duplicate assets, unstable versions, and prereleases", () => {
    const { data, signatures } = fixture();
    expect(() => manifestFor(data, {})).toThrow();
    data.assets.push(data.assets[0]);
    expect(() => manifestFor(data, signatures)).toThrow();
    data.assets.pop();
    data.prerelease = true;
    expect(() => manifestFor(data, signatures)).toThrow();
    expect(versionTuple("1.10.0")[1]).toBeGreaterThan(versionTuple("1.9.0")[1]);
    for (const invalid of ["1.2", "1.2.3-rc1", "01.2.3", "v1.2.3"]) {
      expect(() => versionTuple(invalid)).toThrow();
    }
  });
});
