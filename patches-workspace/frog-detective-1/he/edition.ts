import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { load } from "unity-asset-reader";

type Catalog = { m_InternalIds: string[]; m_EntryDataString: string; m_BucketDataString: string };
const paths = {
  language: "Assets/_aaResources/Localisation/I2Languages.asset",
  neat: "Assets/_aaResources/TextAssets/Fonts/FrogDetectiveNeat.asset",
  messy: "Assets/_aaResources/TextAssets/Fonts/HauntedislandMessy.asset",
  title: "Assets/_EntireMystery/_Art/fd_logo_1024 SDF.png",
  wrapper: "Assets/_ep1/models/toothpaste.fbm/toothpaste texture.png",
};

// Addressables maps one asset to multiple entries for its labels and aliases.
// A dependency bucket may also contain fonts used by the language table.
export function resolveBundles(catalog: Catalog, dir: string) {
  const entries = Buffer.from(catalog.m_EntryDataString, "base64");
  const buckets = Buffer.from(catalog.m_BucketDataString, "base64");
  const count = entries.readInt32LE(0);
  assert.equal(entries.length, 4 + count * 28);
  const deps: number[][] = [];
  for (let pos = 4; pos < buckets.length; ) {
    const size = buckets.readInt32LE(pos + 4);
    assert(size >= 0 && pos + 8 + size * 4 <= buckets.length);
    deps.push(Array.from({ length: size }, (_, i) => buckets.readInt32LE(pos + 8 + i * 4)));
    pos += 8 + size * 4;
  }
  assert.equal(deps.length, buckets.readInt32LE(0));
  const names = Array.from(
    { length: count },
    (_, i) => catalog.m_InternalIds[entries.readInt32LE(4 + 28 * i)]
  );
  function find(asset: string) {
    const candidates = new Set<string>();
    for (const [i, name] of names.entries()) {
      if (name !== asset) continue;
      const refs = deps[entries.readInt32LE(12 + i * 28)];
      assert(refs, asset);
      for (const n of refs) {
        const value = names[n];
        if (value?.endsWith(".bundle")) candidates.add(basename(value.replaceAll("\\", "/")));
      }
    }
    const matches = [...candidates].filter((file) => {
      assert(/^[a-zA-Z0-9_.-]+\.bundle$/.test(file), file);
      if (asset !== paths.language) return true;
      return [...load(readFileSync(join(dir, file))).assets()].some(
        (a) => a.type === "MonoBehaviour" && a.reader.readTypeTree().mSource
      );
    });
    assert.equal(matches.length, 1, "Expected one bundle for " + asset);
    assert(existsSync(join(dir, matches[0])), matches[0]);
    return matches[0];
  }
  const result = {
    language: find(paths.language),
    neat: find(paths.neat),
    messy: find(paths.messy),
    title: find(paths.title),
    wrapper: find(paths.wrapper),
  };
  assert.equal(new Set(Object.values(result)).size, 5);
  return result;
}

export function edition() {
  const windows = process.env.FROG_WINDOWS_ROOT;
  const root = resolve(
    windows ||
      join(homedir(), "Library/Application Support/Steam/steamapps/common/Frog_Detective_1")
  );
  const data = windows
    ? globSync("*_Data", { cwd: root }).filter((name) => {
        const exe = name.slice(0, -5) + ".exe";
        return existsSync(join(root, exe)) && existsSync(join(root, name, "app.info"));
      })
    : ["The_Haunted_Island.app/Contents/Resources/Data"];
  assert.equal(data.length, 1, "Expected one Unity game with a matching executable");
  assert.equal(
    readFileSync(join(root, data[0], "app.info"), "utf8")
      .replaceAll("\r\n", "\n")
      .trim(),
    "Worm Club\nThe Haunted Island"
  );
  const aa = data[0] + "/StreamingAssets/aa";
  const platform = windows ? "windows" : "osx";
  const relative = aa + (windows ? "/StandaloneWindows64/" : "/StandaloneOSX/");
  const dir = join(root, relative) + sep;
  const catalog: Catalog = JSON.parse(readFileSync(join(root, aa, "catalog.json"), "utf8"));
  const bundles = resolveBundles(catalog, dir);
  return { dir, bundles, relative, platform, stage: windows ? "stage/windows/" : "stage/" };
}
