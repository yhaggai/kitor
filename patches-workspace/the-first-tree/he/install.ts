import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = import.meta.dirname;
const manifest: {
  windows?: boolean;
  original: Record<string, string>;
  files: Record<string, string>;
} = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const windows = manifest.windows === true;
if (windows) assert(process.argv[2], "Pass the Steam game directory containing TheFirstTree.exe");
const source = resolve(
  process.argv[2] ??
    join(
      homedir(),
      "Library/Application Support/Steam/steamapps/common/The First Tree/TheFirstTree.app"
    )
);
const dest = resolve(root, windows ? "../The First Tree Hebrew" : "../The First Tree Hebrew.app");
assert(!existsSync(dest), "Move the existing Hebrew copy aside first.");
if (windows) {
  verify(
    join(source, "TheFirstTree.exe"),
    "47ba0698452ab610de5d1f200bd307ddd5ef73e7e18205b6f6e7f46f310f5c82"
  );
  verify(
    join(source, "TheFirstTree_Data/StreamingAssets/subtitles_en.xml"),
    "90894de515a98c4672664f8c8dd3be83996e1e6a5d91b122e371b01780ca9a1a"
  );
}
const data = windows ? "TheFirstTree_Data" : "Contents/Resources/Data";
function verify(file: string, expected: string) {
  assert(lstatSync(file).isFile(), file);
  assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"), expected, file);
}
for (const [file, sha] of Object.entries(manifest.original)) verify(join(source, data, file), sha);
const temp = mkdtempSync(join(dirname(dest), ".tree-stage-"));
const stage = join(temp, "TheFirstTree.app");
if (windows)
  cpSync(source, stage, {
    recursive: true,
    filter: (file) => {
      assert(!lstatSync(file).isSymbolicLink(), "Unexpected link " + file);
      return true;
    },
  });
else execFileSync("/bin/cp", ["-cR", source, stage]);
for (const [file, sha] of Object.entries(manifest.files)) {
  assert(/^(Managed\/[\w.-]+|StreamingAssets\/(TreeHE\/)?[\w.-]+)$/.test(file));
  const target = join(stage, data, file);
  mkdirSync(dirname(target), { recursive: true });
  if (file in manifest.original) {
    const patch = join(root, file.slice(8) + ".patch");
    const bytes = readFileSync(patch),
      old = readFileSync(join(source, data, file));
    const chunks: Buffer[] = [];
    for (let p = 0; p < bytes.length; ) {
      const from = bytes.readUInt32LE(p),
        n = bytes.readUInt32LE(p + 4),
        extra = bytes.readUInt32LE(p + 8);
      p += 12;
      assert(from + n <= old.length && p + extra <= bytes.length);
      chunks.push(old.subarray(from, from + n), bytes.subarray(p, p + extra));
      p += extra;
    }
    writeFileSync(target + ".new", Buffer.concat(chunks), { flag: "wx" });
    verify(target + ".new", sha);
    renameSync(target + ".new", target);
  } else {
    assert(!existsSync(target), file);
    copyFileSync(join(root, file), target);
  }
  verify(target, sha);
}
for (const [file, sha] of Object.entries(manifest.original)) verify(join(source, data, file), sha);
renameSync(stage, dest);
rmdirSync(temp);
console.log("Ready", dest);
