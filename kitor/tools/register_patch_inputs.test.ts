import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hydrate } from "./hydrate_patch_inputs";
import { registerPatchInputs } from "./register_patch_inputs";

test("registers and deduplicates generated assets, then reconstructs them", () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "kitor-register-")));
  try {
    const paths = ["patches-workspace/a/he/asset.bin", "patches-workspace/b/he/asset.bin"];
    mkdirSync(join(root, "kitor/tools"), { recursive: true });
    writeFileSync(
      join(root, "kitor/tools/patch-build-inputs.json"),
      JSON.stringify({ schema_version: 2, assets: [], bundles: {} })
    );
    writeFileSync(join(root, ".gitignore"), "dist\n");
    for (const path of paths) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), "identical content");
    }
    const output = join(root, "bundles");
    const manifest = registerPatchInputs(root, paths, output);
    expect(Object.keys(manifest.bundles)).toHaveLength(1);
    expect(manifest.assets[0].segments).toEqual(manifest.assets[1].segments);
    expect(registerPatchInputs(root, paths, output)).toEqual(manifest);
    expect(readFileSync(join(root, ".gitignore"), "utf8")).toContain(`/${paths[0]}`);
    for (const path of paths) rmSync(join(root, path));
    hydrate(root, manifest, "", (key, destination) =>
      writeFileSync(destination, readFileSync(join(output, key.split("/").at(-1)!)))
    );
    for (const path of paths)
      expect(readFileSync(join(root, path), "utf8")).toBe("identical content");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
