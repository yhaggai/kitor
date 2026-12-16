import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { diffSync, patchSync } from "@bsdiff-rust/node";
import { fontBundle } from "./fonts.ts";
import { imageBundle } from "./images.ts";
import { replaceLanguageDisplayName } from "./language_display_name.ts";
import { replaceLoadingLabel } from "./loading_literal.ts";
import {
  readIndex,
  readRows,
  root,
  sha,
  stagedBundlePath,
  validate,
  writeJson,
} from "./text_pipeline.ts";
import { legacyText, lockitBundle } from "./unity_assets.ts";

const { values } = parseArgs({
  options: {
    mac: { type: "string" },
    windows: { type: "string" },
    font: { type: "string", default: join(root, "Assistant.ttf") },
    output: { type: "string" },
  },
});
const platforms = {
  osx: { path: values.mac, data: "Contents/Resources/Data", bundle: "OSX" },
  windows: { path: values.windows, data: "disco_Data", bundle: "Windows" },
};
if ((!values.mac || !values.windows) && (!values.output || (!values.mac && !values.windows))) {
  throw new Error("Supply --mac and --windows, or specify --output for a single-platform build");
}
const inputs = Object.entries(platforms).filter(([, config]) => config.path);
const output = resolve(values.output ?? root);
function safeDestination(path: string) {
  let destination = path;
  for (const [, config] of inputs) {
    destination = stagedBundlePath(config.path!, destination);
  }
  return destination;
}
safeDestination(output);
const font = resolve(values.font);
type Baseline = {
  platforms: Record<string, { files: { path: string; original_sha256: string }[] }>;
};
const baseline: Baseline = JSON.parse(readFileSync(join(root, "patch.json"), "utf8"));
const kinds = ["lockits", "fonts", "images", "loading-literal", "language-display-name"];
const sources = inputs.flatMap(([platform, config]) =>
  kinds.map((kind) => {
    const path =
      kind === "loading-literal"
        ? `${config.data}/il2cpp_data/Metadata/global-metadata.dat`
        : kind === "language-display-name"
          ? `${config.data}/resources.assets`
          : `${config.data}/StreamingAssets/AssetBundles/${config.bundle}/${kind}/arabic`;
    const source = resolve(config.path!, path);
    const fingerprint = baseline.platforms[platform].files.find((file) => file.path === path);
    if (!fingerprint || sha(readFileSync(source)) !== fingerprint.original_sha256) {
      throw new Error(`Expected pristine Steam input for ${platform}/${kind} at ${source}`);
    }
    return { platform, kind, path, source, original_sha256: fingerprint.original_sha256 };
  })
);
const rows = readRows();
const report = validate(rows, readIndex());
const translated = rows.filter((row) => row.hebrew);
const translations = Object.fromEntries(translated.map((row) => [row.key, row.hebrew]));
const fallback = Object.fromEntries(
  rows.filter((row) => !row.hebrew).map((row) => [row.key, row.english])
);

const stage = mkdtempSync(join(tmpdir(), "disco-build-"));
try {
  const version = "0.1.3";
  const manifest = {
    schema_version: 1,
    scummvm_id: "disco-elysium",
    language: "he",
    version,
    release_revision: 4,
    filename: `Disco-Elysium-Hebrew-${version}.zip`,
    platforms: Object.fromEntries(inputs.map(([name]) => [name, { files: [] as unknown[] }])),
  };
  const fingerprints: Record<string, unknown> = {};
  const glyphs: Record<string, number> = {};
  for (const { platform, kind, path, source, original_sha256 } of sources) {
    const relativeDelta = `payload/${platform}/${kind}.bsdiff`;
    const delta = join(stage, relativeDelta);
    mkdirSync(dirname(delta), { recursive: true });
    const compiled = join(stage, "compiled");
    let after: Buffer;
    if (kind === "fonts") {
      const result = await fontBundle(
        readFileSync(source),
        Object.values({ ...fallback, ...translations, ...legacyText }),
        font
      );
      glyphs[platform] = result.glyphs;
      after = result.output;
    } else if (kind === "images") after = await imageBundle(source, translations, font);
    else if (kind === "lockits") after = lockitBundle(readFileSync(source), translations, fallback);
    else if (kind === "language-display-name")
      after = replaceLanguageDisplayName(readFileSync(source));
    else if (kind === "loading-literal") after = replaceLoadingLabel(readFileSync(source));
    else throw new Error(`Unsupported asset ${kind}`);
    writeFileSync(compiled, after);
    diffSync(source, compiled, delta);
    const check = join(stage, "roundtrip");
    patchSync(source, check, delta);
    if (!readFileSync(check).equals(after)) throw new Error(`Delta round-trip failed for ${kind}`);
    const installed_sha256 = sha(after);
    const deltaBytes = readFileSync(delta);
    manifest.platforms[platform].files.push({
      path,
      operation: "modify",
      original_sha256,
      installed_sha256,
      source: { kind: "bsdiff", path: relativeDelta, sha256: sha(deltaBytes), input: path },
    });
    fingerprints[`${platform}/${kind}`] = {
      source_sha256: original_sha256,
      output_sha256: installed_sha256,
      delta_bytes: deltaBytes.length,
    };
    console.log(`Verified ${platform}/${kind}`);
  }
  const patchManifest = safeDestination(join(output, "patch.json"));
  const buildManifest = safeDestination(join(output, "package-build.json"));
  const payloads = sources.map(({ platform, kind }) => {
    const path = `payload/${platform}/${kind}.bsdiff`;
    return { path, destination: safeDestination(join(output, path)) };
  });
  for (const { path, destination } of payloads) {
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(stage, path), destination);
  }
  writeJson(patchManifest, manifest);
  writeJson(buildManifest, {
    schema_version: 1,
    csv_sha256: sha(readFileSync(join(root, "translations.csv"))),
    compiler_sha256: sha(
      Buffer.concat(
        [
          "build_package.ts",
          "text_pipeline.ts",
          "loading_literal.ts",
          "unity.ts",
          "textures.ts",
          "fonts.ts",
          "images.ts",
          "package-lock.json",
          "unity_assets.ts",
          "unity_extract.ts",
          "language_display_name.ts",
        ].map((file) => readFileSync(join(root, file)))
      )
    ),
    translated: translated.length,
    source_entries: report.entries,
    font: "Assistant and Noto Sans",
    font_sha256: sha(readFileSync(font)),
    fallback_font_sha256: sha(readFileSync(join(root, "NotoSans.ttf"))),
    font_license: "SIL Open Font License 1.1",
    glyphs_added: glyphs,
    platforms: fingerprints,
    release_ready: false,
  });
} finally {
  rmSync(stage, { recursive: true, force: true });
}
