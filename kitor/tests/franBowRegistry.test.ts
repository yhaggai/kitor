import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { validateRegistry } from "@kitor/registry/schema";
import registry from "../patches/registry.json";
import covers from "../src/data/game-box-covers.json";

test("Fran Bow detection requires the Windows Unity edition", () => {
  const game = validateRegistry(registry).games.find((g) => g.scummvm_id === "fran-bow");
  expect(game).toMatchObject({
    steam_app_id: 362680,
    discover_without_patch: true,
    patches: [],
    behavior: {
      detection: {
        mode: "layouts",
        layouts: [
          {
            required_files: [
              "Fran Bow.exe",
              "Fran Bow_Data/app.info",
              "Fran Bow_Data/Managed/Assembly-CSharp.dll",
              "Fran Bow_Data/resources.assets",
            ],
            file_checks: [
              {
                kind: "text",
                path: "Fran Bow_Data/app.info",
                equals: "Killmonday Games AB\nFran Bow",
                normalization: "trim_crlf",
              },
            ],
          },
        ],
      },
    },
  });
});
test("Fran Bow bundles both localized box covers", () => {
  for (const lang of ["en", "he"] as const) {
    const src = covers["fran-bow"][lang].src;
    expect(src).toBe("/covers/fran-bow/" + lang + ".webp");
    expect(existsSync(join(import.meta.dir, "../public", src))).toBe(true);
  }
});
