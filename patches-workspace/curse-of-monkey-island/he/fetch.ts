import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { build } from "../../../kitor/tools/build_patch_packages";
import { hydratePatchInputs } from "../../../kitor/tools/hydrate_patch_inputs";

// Catalog 006, AdventureBrew COMI 1.1. Extract data only, never run the installer.
const url =
  "https://github.com/adventurebrew/scummworks/releases/download/COMI-1.1/CurseOfMonkeyIsland-Heb-AdventureBrew.exe";
const installerHash = "2d4040db69a26ace06891fe058359ecfb75aadf0c6d199aaa1fb9318ce63c78a";
const archives = [
  [
    "22cf910b853db0615b6e86b4fb320144bd807c99b5e93619bfaefa8a9d06d3b9",
    "bd7e91d27774a1e7c73a92afae1810f387cdb58474076dcc170b91e9bc1d684d",
  ],
  [
    "fd71129d567c788555fdd55b870f52eb609582f12520b4474e7fb7c3827ca9e1",
    "826521858a49058259c61a2da5e0d4fb859f4c11ccd0fab8a1b2965ab9037985",
  ],
  [
    "3ee1ed35fefe472eb3a5ec35086650fcff96ee2752e1bc9d7831167c6c2413ac",
    "831483afda75ff2f41240e03569babd724d797da07073ca924c9c5a7b7bee49e",
  ],
];
const resources = {
  "FONT0.NUT": "22145873f8beae7bfaa0e13f88e25b7f480d5e367fdb7d9c3bb119a9ab1ecc03",
  "FONT1.NUT": "fa5dce384012cf9e5b832f1312e28122df8b2265ed439db8d4117bd6133d017d",
  "FONT2.NUT": "fa5dce384012cf9e5b832f1312e28122df8b2265ed439db8d4117bd6133d017d",
  "FONT3.NUT": "c1a99f65c6a18faa5b5071505c0a0509e8f6552e7d8202e174605f3175beee53",
  "FONT4.NUT": "dcb41776b61851ec84a39d54b810ff32b2b2cc128ee7ac602b657b0232e3b844",
  "LANGUAGE.TAB": "9b64d17419b1509c07332d81edd0552d8db3d79d349e9285e9c702f32129f38c",
  "OPENING.SAN": "bff4ecbea93ba708d89aafbd1b64594c17b322a5942669598910bd4a05cc2152",
};

async function digest(path: string) {
  return createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
}

async function verify(path: string, expected: string) {
  if ((await digest(path)) !== expected) throw new Error(`Unexpected SHA-256: ${path}`);
}

const [original, output] = process.argv.slice(2);
if (!original || !output) {
  throw new Error("Usage: npm run fetch -- ORIGINAL_MONKEY3 NEW_CANDIDATE_DIRECTORY");
}
const destination = resolve(output);
const staging = await mkdtemp(join(dirname(destination), ".comi-"));
try {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`AdventureBrew download failed: HTTP ${response.status}`);
  const installer = join(staging, "source.exe");
  await writeFile(installer, new Uint8Array(await response.arrayBuffer()));
  await verify(installer, installerHash);
  const candidate = join(staging, "candidate");
  const payload = join(candidate, "payload");
  await mkdir(payload, { recursive: true });
  hydratePatchInputs(join(import.meta.dirname, "../../pajama/he/patch.json"));
  const decoder = "payload/xdelta3.exe";
  const decoderHash = "d81f59b2fe5e8589c0ee9782e231c805084f4d23dfade413903a4cad63b4e342";
  await copyFile(
    join(import.meta.dirname, "../../pajama/he/payload/xdelta3.exe"),
    join(candidate, decoder)
  );
  await verify(join(candidate, decoder), decoderHash);
  const deltas = archives.map((_, index) => `PATCHES/patch.la${index}`);
  execFileSync(
    "7z",
    [
      "x",
      installer,
      `-o${payload}`,
      ...deltas,
      ...Object.keys(resources).map((name) => `RESOURCE/${name}`),
    ],
    { stdio: "pipe" }
  );
  const files = [];
  for (const [index, [before, after]] of archives.entries()) {
    const name = `COMI.LA${index}`;
    const source = join(original, name);
    const target = join(staging, name);
    const delta = join(payload, deltas[index]);
    await verify(source, before);
    execFileSync("xdelta3", ["-d", "-s", source, delta, target]);
    await verify(target, after);
    files.push({
      path: name,
      operation: "modify",
      original_sha256: before,
      installed_sha256: after,
      source: {
        kind: "xdelta",
        input: name,
        path: `payload/${deltas[index]}`,
        sha256: await digest(delta),
        windows_tool: decoder,
        windows_tool_sha256: decoderHash,
      },
    });
  }
  for (const [name, before] of Object.entries(resources)) {
    const path = `RESOURCE/${name}`;
    await verify(join(original, path), before);
    const installed = await digest(join(payload, path));
    files.push({
      path,
      operation: "modify",
      original_sha256: before,
      installed_sha256: installed,
      source: { kind: "copy", path: `payload/${path}`, sha256: installed },
    });
  }
  const manifest = {
    schema_version: 1,
    scummvm_id: "curse-of-monkey-island",
    language: "he",
    version: "1.1-kitor1",
    filename: "COMI-Hebrew-1.1-kitor1.zip",
    platforms: { windows: { files }, osx: { files } },
  };
  const manifestPath = join(candidate, "patch.candidate.json");
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const [archive] = build(manifestPath, candidate, { universal: true });
  await mkdir(destination);
  await rename(payload, join(destination, "payload"));
  await rename(manifestPath, join(destination, "patch.candidate.json"));
  await rename(archive, join(destination, manifest.filename));
  console.log(manifest.filename, await digest(join(destination, manifest.filename)));
} finally {
  await rm(staging, { recursive: true, force: true });
}
