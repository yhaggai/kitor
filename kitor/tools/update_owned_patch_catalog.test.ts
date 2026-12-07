import { describe, expect, test } from "bun:test";
import { generate } from "./update_owned_patch_catalog";

describe("owned catalog generation", () => {
  test("indexes all reviewed ownership entries without enabling releases", () => {
    const { catalog, readme } = generate();
    const inventory = JSON.parse(catalog);
    expect(inventory.entries).toHaveLength(28);
    expect(inventory.catalog_entry_count).toBe(inventory.entries.length);
    expect(
      inventory.entries.every(
        (entry: { manifest: string | null }) =>
          !entry.manifest || entry.manifest.startsWith("patches-workspace/")
      )
    ).toBe(true);
    expect(readme).toContain("bun kitor/tools/build_patch_packages.ts");
  });
});
