import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("./patch.json", import.meta.url));

const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
function save(path: string, bytes: Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  return { path, sha256: sha(bytes) };
}
// Convert standalone copy/literal triples to Kitor's bounded reconstruction format.
function recipe(delta: Buffer, input_sha256: string) {
  const operations: ({ offset: number; length: number } | { hex: string })[] = [];
  let output_size = 0;
  for (let p = 0; p < delta.length; ) {
    const offset = delta.readUInt32LE(p),
      length = delta.readUInt32LE(p + 4),
      extra = delta.readUInt32LE(p + 8);
    p += 12;
    assert(p + extra <= delta.length);
    if (length) operations.push({ offset, length });
    if (extra) operations.push({ hex: delta.toString("hex", p, p + extra) });
    p += extra;
    output_size += length + extra;
  }
  return Buffer.from(JSON.stringify({ schema_version: 1, input_sha256, output_size, operations }));
}
function plan(platform: "windows" | "osx") {
  const win = platform === "windows";
  const prefix = win ? "TheFirstTree_Data/" : "Contents/Resources/Data/";
  const folder = win ? "out/TreeHebrewWindows/" : "out/TreeHebrew/";
  const manifest: { original: Record<string, string>; files: Record<string, string> } = JSON.parse(
    readFileSync(folder + "manifest.json", "utf8")
  );
  const files = Object.entries(manifest.files).map(([name, installed_sha256]) => {
    const path = prefix + name,
      original_sha256 = manifest.original[name];
    if (original_sha256) {
      const delta = readFileSync(folder + name.slice(8) + ".patch");
      const asset = save(
        "payload/" + platform + "/" + name + ".json",
        recipe(delta, original_sha256)
      );
      return {
        path,
        operation: "modify",
        original_sha256,
        installed_sha256,
        source: { kind: "reconstruct", input: path, ...asset },
      };
    }
    const data = readFileSync(folder + name);
    assert.equal(sha(data), installed_sha256);
    const asset = save(
      "payload/" + (name.startsWith("Managed/") ? platform + "/" : "") + name,
      data
    );
    return { path, operation: "create", installed_sha256, source: { kind: "copy", ...asset } };
  });
  assert.equal(files.length, 189);
  return { files };
}
const platforms = { windows: plan("windows"), osx: plan("osx") };
for (const { source } of platforms.windows.files)
  assert.equal(
    sha(readFileSync(source.path)),
    source.sha256,
    "Rebuild both platforms from the same CSV"
  );
const version = "0.1.0-beta.1";
writeFileSync(
  "patch.json",
  JSON.stringify(
    {
      schema_version: 1,
      release_revision: 1,
      scummvm_id: "the-first-tree",
      language: "he",
      version,
      filename: "the-first-tree-he-" + version + ".zip",
      platforms,
    },
    null,
    2
  ) + "\n"
);
