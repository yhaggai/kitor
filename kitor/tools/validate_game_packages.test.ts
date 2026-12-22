import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { GameId } from "../../packages/registry/src/index";
import { selectedPackageGames } from "./build_download_packages";
import { packageBuildPlan } from "./validate_game_packages";

describe("game package validation plan", () => {
  test("scope parses game IDs and rejects paths", () => {
    expect(selectedPackageGames("*")).toBeUndefined();
    expect(selectedPackageGames("moomin,undertale,moomin")).toEqual(
      new Set(["moomin", GameId.Undertale])
    );
    expect(() => selectedPackageGames("../game")).toThrow("Invalid package game scope");
  });

  test("selects only affected manifests with the proper output and build options", () => {
    const workspace = mkdtempSync(join(tmpdir(), "kitor-package-plan-"));
    try {
      for (const path of [
        "moomin/he/patch.windows.candidate.json",
        "moomin/he/patch.osx.candidate.json",
        "tentacle/he/patch.json",
        "tentacle/he/patch.remastered-source.json",
        "undertale/he-nikud/patch.json",
      ]) {
        const manifest = join(workspace, path);
        mkdirSync(dirname(manifest), { recursive: true });
        writeFileSync(manifest, "{}");
      }
      const plan = packageBuildPlan(workspace, selectedPackageGames("moomin"));
      expect(
        plan.map((entry) => ({
          ...entry,
          manifest: relative(workspace, entry.manifest).replaceAll("\\", "/"),
        }))
      ).toEqual([
        {
          manifest: "moomin/he/patch.windows.candidate.json",
          output: "dist/candidates",
          options: { platform: "windows" },
        },
        {
          manifest: "moomin/he/patch.osx.candidate.json",
          output: "dist/candidates",
          options: { platform: "osx" },
        },
      ]);
      expect(packageBuildPlan(workspace).length).toBe(5);
      expect(
        packageBuildPlan(workspace, new Set([GameId.DayOfTheTentacle])).map(
          (entry) => entry.options
        )
      ).toEqual([{}, { universal: true }]);
      expect(packageBuildPlan(workspace, selectedPackageGames("missing"))).toEqual([]);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });
});
