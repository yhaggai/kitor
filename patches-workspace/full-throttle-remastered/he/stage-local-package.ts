import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readEntry, withArchive } from "./archive.ts";
import { getFiles, writePackageZip } from "./package-zip.ts";
import { isMenuAtlas, unpackTexture } from "./ui-atlas.ts";

const GAME = "full-throttle-remastered";
const VERSION = "0.1.0-native-candidate";
const FILENAME = `${GAME}-he-${VERSION}-windows.zip`;

interface Override {
  path: string;
  operation: "create";
  installed_sha256: string;
  source: { kind: "copy" | "bsdiff"; path: string; sha256: string; input?: string };
}

function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function run(executable: string, args: string[], input: Buffer): Buffer {
  const result = spawnSync(executable, args, {
    input,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${executable} failed: ${result.stderr.toString().trim()}`);
  return result.stdout;
}

function encodeNumbers(...values: number[]): Buffer {
  const encoded = Buffer.alloc(values.length * 8);
  for (const [i, number] of values.entries()) {
    const sign = number < 0 ? 1n << 63n : 0n;
    encoded.writeBigUInt64LE(BigInt(Math.abs(number)) | sign, i * 8);
  }
  return encoded;
}

function makeDelta(bzip2: string, offset: number, original: Buffer, update: Buffer): Buffer {
  const shared = Math.min(original.length, update.length);
  const difference = Buffer.allocUnsafe(shared);
  for (let index = 0; index < shared; index++) difference[index] = update[index] - original[index];
  const compress = (bytes: Buffer) => run(bzip2, ["-9c"], bytes);
  const control = compress(encodeNumbers(0, 0, offset, shared, update.length - shared, 0));
  const diff = compress(difference);
  const extra = compress(update.subarray(shared));
  return Buffer.concat([
    Buffer.from("BSDIFF40"),
    encodeNumbers(control.length, diff.length, update.length),
    control,
    diff,
    extra,
  ]);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    archive: { type: "string" },
    bzip2: { type: "string", default: "bzip2" },
    "ui-overrides": { type: "string" },
    zip: { type: "boolean" },
  },
});
const [textRoot, fontRoot, output] = positionals;
if (positionals.length !== 3) {
  throw new Error(
    "Usage: bun stage-local-package.ts TEXT FONTS OUTPUT [--archive FULL.DATA] [--ui-overrides DIR] [--zip]"
  );
}

const fonts = join(fontRoot, "fonts");
const fontNames = readdirSync(fonts);
const stems = fontNames
  .filter((name) => name.endsWith(".font"))
  .map((name) => name.slice(0, -5))
  .sort();
const textures = fontNames
  .filter((name) => name.endsWith(".ftx"))
  .map((name) => name.slice(0, -4))
  .sort();
if (
  !stems.length ||
  stems.length !== textures.length ||
  stems.some((stem, index) => stem !== textures[index])
) {
  throw new Error("Both files in each bitmap font pair are required");
}
const sources = ["en.uitext.info", "en.speech.info"].map((name) => ({
  path: `localization/${name}`,
  file: join(textRoot, "localization", name),
}));
for (const stem of stems) {
  for (const ext of ["font", "ftx"])
    sources.push({ path: `fonts/${stem}.${ext}`, file: join(fonts, `${stem}.${ext}`) });
}
const uiRoot = values["ui-overrides"];
if (uiRoot) {
  for (const file of getFiles(uiRoot).filter((name) => name.endsWith(".dxt"))) {
    const path = relative(uiRoot, file).replaceAll("\\", "/");
    if (!isMenuAtlas(path)) throw new Error(`Unexpected menu atlas path: ${path}`);
    unpackTexture(readFileSync(file));
    sources.push({ path, file });
  }
}
for (const { file } of sources) {
  if (!statSync(file).isFile()) throw new Error(`Expected a regular override file: ${file}`);
}

function stage(path: string, update: Buffer, delta?: Buffer): Override {
  const asset = delta ? `deltas/${path}.bsdiff` : `payload/${path}`;
  const data = delta ?? update;
  const destination = join(output, asset);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, data, { flag: "wx" });
  return {
    path,
    operation: "create",
    installed_sha256: sha256(update),
    source: delta
      ? { kind: "bsdiff", path: asset, sha256: sha256(data), input: "full.data" }
      : { kind: "copy", path: asset, sha256: sha256(data) },
  };
}

mkdirSync(output);
const files = values.archive
  ? withArchive(values.archive, (fd, index) =>
      sources.map(({ path, file }) => {
        const entry = index.get(path.toLowerCase());
        if (!entry || entry.compression)
          throw new Error(`Expected a stored archive entry for ${path}`);
        const update = readFileSync(file);
        return stage(
          path,
          update,
          makeDelta(values.bzip2, entry.offset, readEntry(fd, entry), update)
        );
      })
    )
  : sources.map(({ path, file }) => stage(path, readFileSync(file)));

copyFileSync(
  fileURLToPath(
    new URL("../../day-of-the-tentacle-remastered/he/licenses/FONT-OFL.txt", import.meta.url)
  ),
  join(output, "FONT-OFL.txt")
);
const manifest = {
  schema_version: 1,
  scummvm_id: GAME,
  language: "he",
  version: VERSION,
  filename: FILENAME,
  platforms: { windows: { files } },
};
writeFileSync(join(output, "patch.json"), `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
console.log(`Staged ${files.length} create-only operations for the local Windows candidate`);

if (values.zip) {
  const zip = resolve(output, "..", FILENAME);
  writePackageZip(output, zip);
  console.log(zip);
}
