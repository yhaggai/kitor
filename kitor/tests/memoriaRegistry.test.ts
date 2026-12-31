import { expect, test } from "bun:test";

import { validateRegistry } from "@kitor/registry/schema";
import registry from "../patches/registry.json";
import banners from "../src/data/game-banners.json";
import covers from "../src/data/game-box-covers.json";

test("Memoria discovery checks the executable and archive for Mac and Windows layouts", () => {
  const matches = validateRegistry(registry).games.filter((g) => g.steam_app_id === 243200);
  expect(matches).toHaveLength(1);
  const game = matches[0]!;
  expect(game.scummvm_id).toBe("memoria");
  expect(game.discover_without_patch).toBe(true);
  const detection = game.behavior?.detection;
  if (detection?.mode !== "layouts") throw new Error("Missing layout detection");
  expect(detection.layouts.map((layout) => layout.root)).toEqual([".", "Memoria.app", "."]);
  for (const layout of detection.layouts) {
    const windows = layout.required_files.includes("memoria.exe");
    expect(layout.file_checks).toEqual([
      windows
        ? {
            kind: "digest",
            path: "memoria.exe",
            algorithm: "sha256",
            size: 6397952,
            values: ["5a9870924b61041dac45608dc557ba0dbf383784210a12f702101af06cc8c16f"],
          }
        : {
            kind: "digest",
            path: "Contents/MacOS/Memoria",
            algorithm: "sha256",
            size: 12732428,
            values: ["3668f82c72a38d309ef3e9521182bfa94d683e2dfdd1f6e4a3f1cbba9b4f8f97"],
          },
      {
        kind: "digest",
        path: windows ? "data.vis" : "Contents/Resources/data.vis",
        algorithm: "sha256",
        size: 80470139,
        values: ["6d61941b376a38a09dab856e36c55214287093c677c04a9387ac943644db22c6"],
      },
    ]);
    expect(layout.required_files).toContain(
      windows ? "lua/voices_EN.lua" : "Contents/Resources/lua/voices_EN.lua"
    );
  }
});

test("Memoria artwork resolves from the immutable Cloudflare keys", () => {
  const { en, he, logo, logoHe } = banners.memoria;
  for (const path of [en, he, logo, logoHe, covers.memoria.en.src, covers.memoria.he.src]) {
    expect(new URL(path).hostname).toBe("assets.kitor.click");
    expect(path).toMatch(/\/memoria\/(en|he)\/[a-f0-9]{12,16}\.(webp|png|jpg)$/);
  }
});
