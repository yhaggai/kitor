// Rebuild from a clean Steam installation and the extracted upstream translation.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const [translation, mac, windows] = process.argv.slice(2);
if (!windows) throw Error("Usage: node package.cjs Hebrew.tra mac-resources windows-directory");
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");
const read = (root, name) => fs.readFileSync(path.join(root, name));
const version = "1.0.0-steam-kitor1";
const stage = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "gemini-build-"));
if (
  hash(fs.readFileSync(translation)) !==
  "5d8d06ce3ebdd88fea48d360dde31785baeef6b10dd33087b0efc3ed527ad6e3"
) {
  throw Error("Expected Hebrew.tra from the upstream v1.0.0 installer");
}
const archive = read(mac, "ac2game.dat");
const exe = read(windows, "Gemini Rue.exe");
const base = exe.length - archive.length - 20;
if (
  hash(exe) !== "c12c5bda3b91fbcf973e2eb66c72b84d360866987b2e76d3b1b6e32132f3bc16" ||
  !exe.subarray(base, -20).equals(archive) ||
  !read(mac, "acsetup.cfg").equals(read(windows, "acsetup.cfg")) ||
  !read(mac, "German.tra").equals(read(windows, "German.tra"))
)
  throw Error("Unexpected Steam edition");
function asset(name, data) {
  const file = "payload/" + name;
  fs.writeFileSync(path.join(__dirname, file), data);
  return { path: file, sha256: hash(data) };
}
function plan(root, input, offset) {
  const original = read(root, input);
  const patched = read(stage, "ac2game.dat");
  const operations = [];
  let cursor = 0;
  function copyTo(end) {
    if (end > cursor) operations.push({ offset: cursor, length: end - cursor });
    cursor = end;
  }
  // Only store changed archive directory entries and the remapped font.
  for (let i = 0; i < archive.length; i++) {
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
  const settings = config.toString().replace(/^translation=$/m, "translation=Hebrew");
  if (!settings.includes("translation=Hebrew")) throw Error("Unexpected AGS settings");
  const files = [
    {
      path: input,
      operation: "modify",
      original_sha256: hash(original),
      installed_sha256: hash(output),
      source: {
        kind: "reconstruct",
        input,
        ...asset(input + ".json", JSON.stringify(recipe) + "\n"),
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
    const source = { kind: "copy", ...asset(name, read(stage, name)) };
    files.push({ path: name, operation: "install", installed_sha256: source.sha256, source });
  }
  return { files };
}
try {
  execFileSync(process.execPath, [
    path.join(__dirname, "build-steam-translation.cjs"),
    translation,
    path.join(mac, "German.tra"),
    stage,
    path.join(mac, "ac2game.dat"),
  ]);
  fs.mkdirSync(path.join(__dirname, "payload"), { recursive: true });
  const manifest = {
    schema_version: 1,
    release_revision: 1,
    scummvm_id: "gemini-rue",
    language: "he",
    version,
    filename: "gemini-rue-he-" + version + ".zip",
    platforms: {
      windows: plan(windows, "Gemini Rue.exe", base),
      osx: plan(mac, "ac2game.dat", 0),
    },
  };
  fs.writeFileSync(path.join(__dirname, "patch.json"), JSON.stringify(manifest, null, 2) + "\n");
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
