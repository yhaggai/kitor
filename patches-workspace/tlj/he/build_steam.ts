/** Steam depot 6311, manifest 404429144808164178. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { build } from "../../../kitor/tools/build_patch_packages";
import { hydratePatchInputs } from "../../../kitor/tools/hydrate_patch_inputs";

export const steamVersion = "catalog-20261025-steam1";

export function buildSteam(output: string) {
  const source = join(import.meta.dir, "patch.json");
  hydratePatchInputs(source);
  const manifest = JSON.parse(readFileSync(source, "utf8"));
  manifest.version = steamVersion;
  manifest.filename = `tlj-he-${steamVersion}.zip`;
  const chapters = manifest.files.find((file: { path: string }) => file.path === "chapters.ini");
  chapters.original_sha256 = "1aee5ccf4a8a4928195238791780d35aebcc6217fe11908f708bfb58a7db1892";
  const stage = mkdtempSync(join(tmpdir(), "tlj-steam-package-"));
  try {
    cpSync(join(import.meta.dir, "payload"), join(stage, "payload"), { recursive: true });
    mkdirSync(join(stage, "recipes"));
    function reconstruct(
      target: string,
      size: number,
      offset: number,
      hex: string,
      original: string,
      patched: string
    ) {
      const path = `recipes/${target}.json`;
      const recipe = {
        schema_version: 1,
        input_sha256: original,
        output_size: size,
        operations: [
          { offset: 0, length: offset },
          { hex },
          { offset: offset + 1, length: size - offset - 1 },
        ],
      };
      const bytes = JSON.stringify(recipe, null, 2) + "\n";
      writeFileSync(join(stage, path), bytes);
      manifest.files.push({
        path: target,
        operation: "modify",
        original_sha256: original,
        installed_sha256: patched,
        source: {
          kind: "reconstruct",
          input: target,
          path,
          sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex"),
        },
      });
    }
    // Hebrew Stark detector archive signature.
    reconstruct(
      "x.xarc",
      3032,
      22,
      "01",
      "2b1545a9ac40493f9e16ddb19522ddc57c2134e5af77eb39465d8c21352731f8",
      "e8f217666a04cf4df537df901f350a5bf716bcd22256dac5aa88f1f76b6693f0"
    );
    // Hide the unreadable bitmap to select ScummVM's dialog fallback.
    reconstruct(
      "game.exe",
      95744,
      78432,
      "94",
      "14ecbd33415cf95bccf3e76d563e02843ab5dbbe0efc0d550827f27e681c00d3",
      "d349a0d664a37425d3ba9288cc0ebf58a52f4fd9b9b45d67cdae3ed19d8e0716"
    );
    const path = join(stage, "patch.json");
    writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
    return build(path, output, { universal: true });
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const { values } = parseArgs({ options: { output: { type: "string" } } });
  if (!values.output) throw new Error("--output is required");
  console.log(buildSteam(values.output));
}
