import { expect, test } from "bun:test";
import registry from "../patches/registry.json";
import { patchOptionLabel, selectedPatchOption } from "../src/lib/patchOptions";
import type { AvailablePatchInfo, InstalledPatchInfo } from "../src/store/store";

const available: AvailablePatchInfo[] = ["he", "he-x-nikud"].map((language) => ({
  language,
  version: "1",
  release_revision: 1,
  author: "",
  description: "",
}));
const installed: InstalledPatchInfo[] = [
  {
    id: 1,
    scummvm_id: "undertale",
    language: "he-x-nikud",
    version: "1",
    release_revision: 1,
    status: "active",
    installed_date: "2026-10-31",
  },
];

test("new installs default to unpointed Hebrew and offer both labels", () => {
  expect(selectedPatchOption(available, [], "")?.language).toBe("he");
  const languages = available.map((option) => option.language);
  expect(languages.map((language) => patchOptionLabel(language, languages))).toEqual([
    "Hebrew without nikud",
    "Hebrew with nikud",
  ]);
});
test("installed nikud stays selected instead of the first catalog entry", () => {
  expect(selectedPatchOption(available, installed, "")?.language).toBe("he-x-nikud");
});
test("explicit choice survives restoring the installed option", () => {
  expect(selectedPatchOption(available, installed, "he")?.language).toBe("he");
  expect(selectedPatchOption(available, [], "he")?.language).toBe("he");
});
test("missing options and an empty catalog are handled", () => {
  expect(selectedPatchOption(available, [], "gone")?.language).toBe("he");
  expect(selectedPatchOption([], installed, "")).toBeUndefined();
});

test("Unavowed offers a single Hebrew patch, including for legacy installations", () => {
  const patches = registry.games.find((game) => game.scummvm_id === "unavowed")?.patches ?? [];
  expect(patches.map((patch) => patchOptionLabel(patch.language))).toEqual(["Hebrew"]);
  expect(selectedPatchOption(patches, [], "")?.version).toBe("0.2.0");
  expect(selectedPatchOption(patches, installed, "")?.language).toBe("he");
});

test("Frog Detective offers the original audio and Hebrew dubbing separately", () => {
  const game = registry.games.find((item) => item.scummvm_id === "frog-detective-1");
  if (!game) throw new Error("Missing Frog Detective registry entry");
  const languages = [...new Set(game.patches.map((patch) => patch.language))];
  expect(languages).toEqual(["he", "he-x-dub"]);
  expect(languages.map((language) => patchOptionLabel(language, languages))).toEqual([
    "Hebrew with original voices",
    "Hebrew with Hebrew voices",
  ]);
});

test("Moomin distinguishes the original voices from Hebrew dubbing", () => {
  const game = registry.games.find((entry) => entry.scummvm_id === "moomin-midsummer-madness");
  if (!game) throw new Error("Missing Moomin registry entry");
  const languages = game.patches.map((patch) => patch.language);
  expect(languages.map((language) => patchOptionLabel(language, languages))).toEqual([
    "Hebrew with original voices",
    "Hebrew with Hebrew voices",
  ]);
  expect(game.patches[1].publish).toBe(true);
  expect(selectedPatchOption(game.patches, [], "")?.language).toBe("he");
  expect(selectedPatchOption(game.patches, [], "he-x-dub")?.language).toBe("he-x-dub");
});
