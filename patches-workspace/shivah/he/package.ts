// Rebuild from a clean Steam installation and the extracted upstream translation.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { catalog } from "./catalog.ts";
import { fitRavnetLogin } from "./ravnet.ts";
import { embedFont } from "./embed-font.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(
  new URL("./patch.json", import.meta.url),
  new URL("../../sq6/he/patch.json", import.meta.url)
);

const [translation, mac, windows] = process.argv.slice(2);
if (!windows) throw Error("Usage: node package.ts Hebrew.tra mac-resources windows-directory");
const hash = (data: string | Buffer) => crypto.createHash("sha256").update(data).digest("hex");
const read = (root: string, name: string) => fs.readFileSync(path.join(root, name));
const candidateDirectory = process.argv[5];
const outputDirectory = candidateDirectory ? path.resolve(candidateDirectory) : import.meta.dirname;
const version = "1.0.0-steam-kitor3";
if (
  hash(fs.readFileSync(translation)) !==
  "565f13707f691e1aafac7b25d4ae4f2b80751922f47d7be8643566fc178bf059"
) {
  throw Error("Expected Hebrew.tra from Shivah-Heb.exe");
}
const archive = read(mac, "ac2game.dat");
const exe = read(windows, "Shivah.exe");
const base = exe.length - archive.length - 20;
if (
  hash(exe) !== "ca876905ca42ef194294c949d3e784da8763fc8de6106015076880ecda0b8761" ||
  !exe.subarray(base, -20).equals(archive) ||
  !read(mac, "acsetup.cfg").equals(read(windows, "acsetup.cfg"))
)
  throw Error("Unexpected Steam edition");
function asset(name: string, data: string | Buffer) {
  const file = `payload/${name}`;
  fs.writeFileSync(path.join(outputDirectory, file), data);
  return { path: file, sha256: hash(data) };
}
type Asset = ReturnType<typeof asset>;
type Copy = Asset & { kind: "copy" };
type PatchFile = { path: string; installed_sha256: string } & (
  | { operation: "install"; source: Copy }
  | {
      operation: "modify";
      original_sha256: string;
      source: Copy | (Asset & { kind: "reconstruct"; input: string });
    }
);
function plan(root: string, input: string, offset: number) {
  const original = read(root, input);
  const patched = assets["ac2game.dat"];
  const operations: ({ offset: number; length: number } | { hex: string })[] = [];
  let cursor = 0;
  function copyTo(end: number) {
    if (end > cursor) operations.push({ offset: cursor, length: end - cursor });
    cursor = end;
  }
  // Keep each quote bitmap in a single operation, including transparent pixels.
  let quoteIndex = 0;
  for (let i = 0; i < archive.length; i++) {
    const quote = quoteRanges[quoteIndex];
    if (quote?.start === i) {
      quoteIndex++;
      copyTo(offset + i);
      operations.push({ hex: patched.subarray(i, quote.end).toString("hex") });
      cursor = offset + quote.end;
      i = quote.end - 1;
      continue;
    }
    if (archive[i] === patched[i]) continue;
    copyTo(offset + i);
    operations.push({ hex: patched.subarray(i, i + 1).toString("hex") });
    cursor++;
  }
  copyTo(offset + archive.length);
  operations.push({ hex: patched.subarray(archive.length).toString("hex") });
  copyTo(original.length);
  const output = Buffer.concat([
    original.subarray(0, offset),
    patched,
    original.subarray(offset + archive.length),
  ]);
  const recipe = {
    schema_version: 1,
    input_sha256: hash(original),
    output_size: output.length,
    operations,
  };
  const config = read(root, "acsetup.cfg");
  const settings = config.toString() + "\r\n[language]\r\ntranslation=Hebrew\r\n";
  if (hash(config) !== "5dab13119f32a61645667bc9d0b0aa7e86fa7a790292742dde55c353240f47a3")
    throw Error("Unexpected AGS settings");
  const files: PatchFile[] = [
    {
      path: input,
      operation: "modify",
      original_sha256: hash(original),
      installed_sha256: hash(output),
      source: {
        kind: "reconstruct",
        input,
        ...asset(`${input}.json`, `${JSON.stringify(recipe)}\n`),
      },
    },
    {
      path: "acsetup.cfg",
      operation: "modify",
      original_sha256: hash(config),
      installed_sha256: hash(settings),
      source: { kind: "copy", ...asset("acsetup.cfg", settings) },
    },
  ];
  for (const name of ["Hebrew.tra", "NotoSansHebrew-OFL.txt"]) {
    const source: Copy = { kind: "copy", ...asset(name, assets[name]) };
    files.push({ path: name, operation: "install", installed_sha256: source.sha256, source });
  }
  return { files };
}
const { quoteRanges, ...embedded } = embedFont(path.join(mac, "ac2game.dat"), true);
const suppliedTranslation = fs.readFileSync(translation);
const assets: Record<string, Buffer> = {
  ...embedded,
  "Hebrew.tra": fitRavnetLogin(suppliedTranslation),
};
fs.mkdirSync(path.join(outputDirectory, "payload"), { recursive: true });
const manifest = {
  schema_version: 1,
  release_revision: 2,
  scummvm_id: "shivah",
  language: "he",
  version,
  filename: `shivah-he-${version}.zip`,
  platforms: {
    windows: plan(windows, "Shivah.exe", base),
    osx: plan(mac, "ac2game.dat", 0),
  },
};
fs.writeFileSync(
  path.join(outputDirectory, "patch.json"),
  `${JSON.stringify(manifest, null, 2)}\n`
);
const reopened = read(outputDirectory, "payload/Hebrew.tra");
if (!reopened.equals(assets["Hebrew.tra"])) throw Error("Translation changed during packaging");
fs.writeFileSync(
  path.join(outputDirectory, "translations.json"),
  JSON.stringify(catalog(reopened), null, 2) + "\n"
);
