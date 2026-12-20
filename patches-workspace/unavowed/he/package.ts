import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(
  new URL("./patch.json", import.meta.url),
  new URL("../../sq6/he/patch.json", import.meta.url)
);

const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const windows = process.argv[2];
assert(windows, "Supply the Windows Steam depot folder");
const mac = join(
  homedir(),
  "Library/Application Support/Steam/steamapps/common/Unavowed/Unavowed.app/Contents/Resources"
);
const source = readFileSync(join(mac, "ac2game.dat"));
const config = readFileSync(join(mac, "acsetup.cfg"));
assert.equal(hash(source), "e21c5c4d9c10e8d7688ecdbfeea6c06b29878b6f4a0d2d435e5c82b485a9ec41");
assert.equal(hash(config), "02535b8e83591718adc71e4900817a5ecbceebdb7cae4def87b0d1f6ea75daeb");
assert(source.equals(readFileSync(join(windows, "unavowed.ags"))));
assert(config.equals(readFileSync(join(windows, "acsetup.cfg"))));

// Reuse unchanged offsets from the player's archive. Coalesce short gaps
// inside the redrawn sprites to avoid thousands of one-pixel operations.
function recipe(output: Buffer) {
  const operations: ({ offset: number; length: number } | { hex: string })[] = [];
  let cursor = 0,
    start = -1,
    last = -1;
  function flush() {
    if (start < 0) return;
    if (start > cursor) operations.push({ offset: cursor, length: start - cursor });
    operations.push({ hex: output.subarray(start, last + 1).toString("hex") });
    cursor = last + 1;
  }
  assert(output.length > source.length);
  for (let i = 0; i < source.length; i += 65536) {
    const end = Math.min(i + 65536, source.length);
    if (source.subarray(i, end).equals(output.subarray(i, end))) continue;
    for (let j = i; j < end; j++) {
      if (source[j] === output[j]) continue;
      if (start < 0 || j - last > 24) {
        flush();
        start = j;
      }
      last = j;
    }
  }
  flush();
  if (cursor < source.length) operations.push({ offset: cursor, length: source.length - cursor });
  operations.push({ hex: output.subarray(source.length).toString("hex") });
  const bytes = Buffer.from(
    JSON.stringify({
      schema_version: 1,
      input_sha256: hash(source),
      output_size: output.length,
      operations,
    }) + "\n"
  );
  assert(bytes.length < 10000000);
  return bytes;
}
for (const [language, edition] of [
  ["he-x-nikud", "Hebrew"],
  ["he", "HebrewPlain"],
] as const) {
  const dir = join("..", language);
  const build = join("local-play/current", edition + ".app/Contents/Resources");
  mkdirSync(join(dir, "payload"), { recursive: true });
  function asset(name: string, bytes: Buffer) {
    const path = "payload/" + name;
    writeFileSync(join(dir, path), bytes);
    return { path, sha256: hash(bytes) };
  }
  const output = readFileSync(join(build, "ac2game.dat"));
  const delta = asset("archive.json", recipe(output));
  const installed_sha256 = hash(output);
  const original_sha256 = hash(source);
  const settings = readFileSync(join(build, "acsetup.cfg"));
  assert(
    settings
      .toString()
      .split(/\r?\n/)
      .includes("translation=" + edition)
  );
  const copies = [
    [
      "acsetup.cfg",
      Buffer.from(settings.toString().replace("translation=HebrewPlain", "translation=Hebrew")),
    ],
    ["Hebrew.tra", readFileSync(join(build, edition + ".tra"))],
    ["NotoSansHebrew-OFL.txt", readFileSync("OFL.txt")],
  ] as const;
  const common = copies.map(([path, data]) => ({
    path,
    ...(path === "acsetup.cfg"
      ? { operation: "modify", original_sha256: hash(config) }
      : { operation: "install" }),
    installed_sha256: hash(data),
    source: { kind: "copy", ...asset(path, data) },
  }));
  const platform = (path: string) => ({
    files: [
      {
        path,
        operation: "modify",
        original_sha256,
        installed_sha256,
        source: { kind: "reconstruct", input: path, ...delta },
      },
      ...common,
    ],
  });
  const version = "0.1.0";
  const manifest = {
    schema_version: 1,
    release_revision: 1,
    scummvm_id: "unavowed",
    language,
    version,
    filename: `unavowed-${language}-${version}.zip`,
    platforms: { windows: platform("unavowed.ags"), osx: platform("ac2game.dat") },
  };
  writeFileSync(join(dir, "patch.json"), JSON.stringify(manifest, null, 2) + "\n");
}
