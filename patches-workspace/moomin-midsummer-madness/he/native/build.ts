import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync as read, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { crc32 } from "node:zlib";
import { saves, translate } from "./database.ts";
import { apply, delta, hash } from "./delta.ts";
import { fonts } from "./fonts.ts";
import { reveal } from "./reveal.ts";
import { unpack } from "./unity.ts";

const base = resolve(import.meta.dirname, "..");
const [win, mac] = process.argv.slice(2);
assert(win && mac, "Provide the Windows depot root and the native Summer_mac.app");
const version = "0.1.6",
  release_revision = 11;
const load = (name: string) => JSON.parse(read(join(base, name), "utf8"));
const write = (name: string, obj: unknown) =>
  writeFileSync(join(base, name), JSON.stringify(obj, null, 2) + "\n");
const manifest = load("patch.windows.candidate.json");
type FileSpec = {
  path: string;
  original_sha256: string;
  installed_sha256: string;
  source: { path: string; sha256: string };
};
const windows: FileSpec[] = manifest.platforms.windows.files;
const donor = (i: number) => {
  // Keep the pre-RTL Windows save repair as a fixed input across rebuilds.
  const item =
      i === 4
        ? {
            ...windows[i],
            installed_sha256: "ad4943bbf15c4a43672e56f1e6213f3f7c7a1ba26f1a04ad5d27ff8c546d6207",
            source: {
              path: "deltas/04-Assembly-CSharp.dll.bsdiff",
              sha256: "0ab79ae306b0da9c077d09f2e231ebeb71e59aea54ce523267b224a5191f071c",
            },
          }
        : windows[i],
    original = join(win, item.path),
    patch = join(base, item.source.path);
  assert.equal(hash(read(original)), item.original_sha256);
  assert.equal(hash(read(patch)), item.source.sha256);
  const out = apply(original, patch);
  assert.equal(hash(out), item.installed_sha256);
  return out;
};
const donors = new Map([1, 2, 4].map((i) => [i, donor(i)]));
function crc(bundle: Buffer) {
  const value = Buffer.alloc(4);
  value.writeUInt32LE(crc32(unpack(bundle).raw));
  return value;
}
for (const platform of ["windows", "osx"] as const) {
  const native = platform === "osx";
  const evidence = native ? "compatibility.osx.json" : "compatibility.json";
  const paths: FileSpec[] = load(evidence).files;
  const inputs = paths.map((f) => join(native ? mac : win, f.path));
  const original = inputs.map((path, i) => {
    const bytes = read(path);
    assert.equal(hash(bytes), paths[i].original_sha256, path);
    return bytes;
  });
  const installed = [
    translate(original[0]),
    ...[1, 2].map((i) =>
      native
        ? fonts(original[i], read(join(win, windows[i].path)), donors.get(i)!, i === 1)
        : donors.get(i)!
    ),
    Buffer.from(original[3]),
    reveal(dirname(inputs[4]), native ? saves(original[4]) : donors.get(4)!),
  ];
  const checks = [];
  for (const i of [0, 1]) {
    const old = crc(original[i]),
      updated = crc(installed[i]);
    const offset = original[3].indexOf(old);
    assert(offset >= 0 && offset === original[3].lastIndexOf(old) && old.readUInt32LE() !== 0);
    updated.copy(installed[3], offset);
    checks.push({ original: old.toString("hex"), installed: updated.toString("hex") });
  }
  const files = [];
  mkdirSync(join(base, "deltas", platform), { recursive: true });
  for (const [i, { path, original_sha256 }] of paths.entries()) {
    const installed_sha256 = hash(installed[i]);
    const asset =
      !native && i !== 4 && donors.has(i)
        ? windows[i].source.path
        : "deltas/" + platform + "/" + basename(path) + ".bsdiff";
    const dest = join(base, asset);
    const sha256 =
      existsSync(dest) && hash(apply(inputs[i], dest)) === installed_sha256
        ? hash(read(dest))
        : await delta(inputs[i], installed[i], dest);
    files.push({
      path,
      operation: "modify",
      original_sha256,
      installed_sha256,
      source: { kind: "bsdiff", path: asset, sha256, input: path },
    });
  }
  const { schema_version, scummvm_id, language } = manifest;
  write("patch." + platform + ".candidate.json", {
    schema_version,
    scummvm_id,
    language,
    version,
    release_revision,
    filename: scummvm_id + "-he-" + version + "-" + platform + ".zip",
    platforms: { [platform]: { files } },
  });
  write(evidence, {
    ...load(evidence),
    patch_version: version,
    download_version: version + "-download1",
    download_release_revision: release_revision + 1,
    release_revision,
    files: files.map(({ path, original_sha256, installed_sha256 }) => ({
      path,
      original_sha256,
      installed_sha256,
    })),
    catalog_sha256: hash(read(join(base, "catalog.csv"))),
    catalog_crcs: checks,
  });
  console.log(platform, checks);
}
