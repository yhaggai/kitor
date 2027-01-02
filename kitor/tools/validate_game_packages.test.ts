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
    expect(
      selectedPackageGames([GameId.Moomin, GameId.Undertale, GameId.Moomin].join(","))
    ).toEqual(new Set([GameId.Moomin, GameId.Undertale]));
    expect(() => selectedPackageGames("../game")).toThrow("Invalid package game scope");
    expect(() => selectedPackageGames("moomin")).toThrow("Invalid package game scope");
  });

  test("selects only affected manifests with the proper output and build options", () => {
    const workspace = mkdtempSync(join(tmpdir(), "kitor-package-plan-"));
    try {
      for (const path of [
        `${GameId.Moomin}/he/patch.windows.candidate.json`,
        `${GameId.Moomin}/he/patch.osx.candidate.json`,
        `${GameId.FrogDetective1}/he-x-dub/patch.windows.candidate.json`,
        `${GameId.DayOfTheTentacle}/he/patch.json`,
        `${GameId.DayOfTheTentacle}/he/patch.remastered-source.json`,
        `${GameId.Undertale}/he-nikud/patch.json`,
      ]) {
        const manifest = join(workspace, path);
        mkdirSync(dirname(manifest), { recursive: true });
        writeFileSync(manifest, "{}");
      }
      const plan = packageBuildPlan(workspace, new Set([GameId.Moomin]));
      expect(
        plan.map((entry) => ({
          ...entry,
          manifest: relative(workspace, entry.manifest).replaceAll("\\", "/"),
        }))
      ).toEqual([
        {
          manifest: `${GameId.Moomin}/he/patch.windows.candidate.json`,
          output: "dist/candidates",
          options: { platform: "windows" },
        },
        {
          manifest: `${GameId.Moomin}/he/patch.osx.candidate.json`,
          output: "dist/candidates",
          options: { platform: "osx" },
        },
      ]);
      expect(packageBuildPlan(workspace).length).toBe(6);
      expect(packageBuildPlan(workspace, new Set([GameId.FrogDetective1]))[0].options).toEqual({
        platform: "windows",
      });
      expect(
        packageBuildPlan(workspace, new Set([GameId.DayOfTheTentacle])).map(
          (entry) => entry.options
        )
      ).toEqual([{}, { universal: true }]);
      expect(packageBuildPlan(workspace, new Set([GameId.Owlboy]))).toEqual([]);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });
});
