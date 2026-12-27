import { describe, expect, test } from "bun:test";
import { validateRegistry } from "@kitor/registry/schema";
import source from "../../kitor/patches/registry.json";
import products from "../../kitor/src-tauri/data/steam_products.json";

describe("Firewatch Steam", () => {
  const game = validateRegistry(source).games.find((entry) => entry.scummvm_id === "firewatch")!;
  const product = products.find((entry) => entry.app_id === 383870 && entry.depot_id === 383872)!;
  const program = "Firewatch.app/Contents/MacOS/Firewatch";
  const layouts = game.behavior!.detection!.layouts!;
  test("Windows checks the Unity player and game data", () => {
    const windows = products.find((entry) => entry.depot_id === 383871)!;
    expect(windows.platform).toBe("windows");
    expect(layouts[3]).toMatchObject({ selected_name: "Firewatch_Data", ancestor: 1 });
    for (const layout of layouts.slice(2)) {
      expect(layout.required_files).toEqual(windows.required_files);
      expect(layout.file_checks?.map((check) => check.path)).toEqual([
        "Firewatch.exe",
        "Firewatch_Data/globalgamemanagers",
      ]);
    }
  });
  test("Steam import, folder and bundle selection use the same installation", () => {
    expect(game.steam_app_id).toBe(product.app_id);
    expect(product).toMatchObject({
      importer: "layout",
      copy_depot: true,
      executable_paths: [program],
    });
    expect(product.platform).toBeUndefined();
    expect(product.games.map((entry) => entry.id)).toContain(game.scummvm_id);
    expect(layouts).toHaveLength(4);
    expect(layouts[0].selected_name).toBeUndefined();
    expect(layouts[1]).toMatchObject({ selected_name: "Firewatch.app", ancestor: 1 });
    for (const layout of layouts.slice(0, 2)) {
      expect(layout.required_files).toEqual(product.required_files);
      expect(layout.required_files).toContain(program);
      expect(layout.file_checks).toEqual([
        {
          kind: "digest",
          path: program,
          algorithm: "sha256",
          values: ["3fccd29657098af651b473668b732fe98f0a249d6ef33fc5f738700cb12341f9"],
        },
      ]);
    }
    for (const profile of [game.behavior!.launch!.original, game.behavior!.launch!.patched]) {
      expect(profile!.commands!.osx).toMatchObject({
        program,
        env: { SteamAppId: "383870", SteamGameId: "383870" },
        required_files: product.required_files!.filter((file) => file !== program),
      });
    }
  });
});
