import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { build } from "../../../../kitor/tools/build_patch_packages";

const [game, artwork, output] = process.argv.slice(2).map((path) => resolve(path));
const payload = join(output, "payload");
await mkdir(output);
await mkdir(payload);
const hash = async (path: string) =>
  createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
type ArtworkChange = {
  path: string;
  operation: "modify";
  original_sha256: string;
  installed_sha256: string;
  source:
    | { kind: "copy"; path: string; sha256: string }
    | {
        kind: "xdelta";
        path: string;
        sha256: string;
        input: string;
        windows_tool: string;
        windows_tool_sha256: string;
      };
};
const changes: ArtworkChange[] = [];
for (const mode of ["backgrounds", "widescreen"]) {
  for (const room of [
    2, 4, 5, 6, 7, 8, 16, 19, 20, 26, 30, 31, 39, 63, 67, 68, 71, 81, 83, 87, 88,
  ]) {
    const file = `bg_${String(room).padStart(4, "0")}.png`;
    const path = `hd/${mode}/${file}`;
    const asset = `payload/${mode}-${file}`;
    await copyFile(join(artwork, mode, file), join(output, asset));
    const installed = await hash(join(output, asset));
    changes.push({
      path,
      operation: "modify",
      original_sha256: await hash(join(game, path)),
      installed_sha256: installed,
      source: { kind: "copy", path: asset, sha256: installed },
    });
  }
}
for (const layer of ["objects", "objects_layers"]) {
  for (const file of (await readdir(join(artwork, layer))).sort()) {
    if (!/^\d{4}_[\w-]+_\d{4}\.png$/.test(file)) throw new Error("Invalid object filename");
    const path = `hd/${layer}/${file}`;
    const asset = `payload/${layer}-${file}`;
    await copyFile(join(artwork, layer, file), join(output, asset));
    const installed = await hash(join(output, asset));
    changes.push({
      path,
      operation: "modify",
      original_sha256: await hash(join(game, path)),
      installed_sha256: installed,
      source: { kind: "copy", path: asset, sha256: installed },
    });
  }
}
const path = "hd/videos/OPENING.mp4";
const delta = "payload/opening.xdelta";
const decoder = "payload/xdelta3.exe";
await copyFile(
  join(import.meta.dirname, "../../../pajama/he/payload/xdelta3.exe"),
  join(output, decoder)
);
execFileSync("xdelta3", [
  "-e",
  "-s",
  join(game, path),
  join(artwork, "OPENING.mp4"),
  join(output, delta),
]);
changes.push({
  path,
  operation: "modify",
  original_sha256: await hash(join(game, path)),
  installed_sha256: await hash(join(artwork, "OPENING.mp4")),
  source: {
    kind: "xdelta",
    path: delta,
    input: path,
    sha256: await hash(join(output, delta)),
    windows_tool: decoder,
    windows_tool_sha256: await hash(join(output, decoder)),
  },
});
const template = "payload/hebrew.ini";
await copyFile(join(import.meta.dirname, "hebrew.ini"), join(output, template));
const configHash = await hash(join(output, template));
const config = {
  path: "kitor-hebrew.ini",
  operation: "create",
  installed_sha256: configHash,
  source: { kind: "copy", path: template, sha256: configHash },
};
const plan = (prefix: string) => ({
  files: [
    config,
    ...changes.map((change) => ({
      ...change,
      path: prefix + change.path,
      source:
        change.source.kind === "xdelta"
          ? { ...change.source, input: prefix + change.path }
          : change.source,
    })),
  ],
});
const manifest = {
  schema_version: 1,
  scummvm_id: "curse-of-monkey-island",
  language: "he",
  version: "2.5.5-kitor2",
  filename: "COMI-HD-Hebrew-2.5.5-kitor2.zip",
  platforms: { osx: plan("Contents/Resources/Game/"), windows: plan("Game/") },
};
const manifestPath = join(output, "patch.json");
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(build(manifestPath, output, { universal: true }));
