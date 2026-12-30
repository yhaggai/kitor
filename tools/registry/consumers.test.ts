import { describe, expect, test } from "bun:test";
import { CatalogSourceType, PatchLanguage, Platform, SourceType, Tag } from "@kitor/registry";
import {
  LanguageSchema,
  PlatformSchema,
  SourceTypeSchema,
  TagSchema,
} from "@kitor/registry/schema";
import banners from "../../assets/game-banners/manifest.json";
import uploads from "../../assets/game-banners/nelly-cootalot-upload-verification.json";
import covers from "../../assets/game-boxes/covers/manifest.json";
import catalogs from "../../kitor/contribution-catalogs.json";
import downloads from "../../kitor/patches/download-packages.json";
import registry from "../../kitor/patches/registry.json";
import desktopBanners from "../../kitor/src/data/game-banners.json";
import desktopCovers from "../../kitor/src/data/game-box-covers.json";
import { patchOptionLabel, selectedPatchOption } from "../../kitor/src/lib/patchOptions";
import {
  categoryLabel,
  categoryLabels,
  hasCategory,
  orderedCategories,
} from "../../packages/ui/src/categories";

describe("shared registry consumers", () => {
  test("Nelly beta links the Windows package and editable Hebrew subtitles", () => {
    const id = "nelly-cootalot";
    const game = registry.games.find((entry) => entry.scummvm_id === id)!;
    expect(game.translation_beta).toBe(true);
    expect(game.platforms).toEqual({ windows: true, osx: false, linux: false });
    const patch = game.patches.find((entry) => entry.language === "he")!;
    expect(patch.download_url).toEndWith(`/patch-${id}-he-v${patch.version}/${patch.filename}`);
    expect(downloads[id].windows.default).toBe(
      `patches-workspace/${id}/he/patch.windows.candidate.json`
    );
    expect(catalogs.find((entry) => entry.game === id)).toMatchObject({
      id,
      path: `patches-workspace/${id}/he/translation-catalog.csv`,
      header: ["key", "english", "hebrew", "context"],
      editable: [2],
    });
  });

  test("Nelly desktop and registry artwork resolves to the four verified uploads", () => {
    const id = "nelly-cootalot";
    const art = covers.games.find((entry) => entry.game_id === id)!.covers;
    const banner = banners.games.find((entry) => entry.game_id === id)!;
    expect(registry.games.find((entry) => entry.scummvm_id === id)?.cover_url).toBe(
      art.en.original_url
    );
    for (const language of ["en", "he"] as const) {
      const cover = art[language];
      expect(desktopCovers[id][language].src).toBe(cover.variant_urls["480"]);
      expect(uploads).toContainEqual({
        url: cover.original_url,
        bytes: cover.bytes,
        sha256: cover.sha256,
      });
      const url = language === "en" ? banner.english_url : banner.url;
      expect(desktopBanners[id][language]).toBe(url);
      const upload = uploads.find((entry) => entry.url === url)!;
      expect(url).toContain(`/banners/${id}/${language}/${upload.sha256.slice(0, 12)}.`);
    }
  });
  test("all vocabulary constants are accepted by their schemas", () => {
    for (const value of Object.values(Tag)) expect(TagSchema.parse(value)).toBe(value);
    for (const value of Object.values(Platform)) expect(PlatformSchema.parse(value)).toBe(value);
    for (const value of Object.values(PatchLanguage))
      expect(LanguageSchema.parse(value)).toBe(value);
    for (const value of Object.values(SourceType))
      expect(SourceTypeSchema.parse(value)).toBe(value);
    expect(SourceTypeSchema.safeParse(CatalogSourceType.Store).success).toBe(false);
  });
  test("every tag has a category label and the established display order is preserved", () => {
    expect(Object.keys(categoryLabels).sort()).toEqual(Object.values(Tag).sort());
    expect(orderedCategories([{ tags: [Tag.Detective, Tag.HotKitor, Tag.Classic] }])).toEqual([
      Tag.HotKitor,
      Tag.Classic,
      Tag.Detective,
    ]);
    expect(categoryLabel(Tag.HotKitor)).toBe("Hot Kitor");
    expect(hasCategory([Tag.Classic], Tag.Detective)).toBe(false);
    expect(hasCategory(undefined, "all")).toBe(true);
  });
  test("niqqud choice selects and labels the matching translation", () => {
    const languages = [PatchLanguage.Hebrew, PatchLanguage.HebrewNiqqud];
    const available = languages.map((language) => ({
      language,
      release_revision: 1,
      version: "1",
      author: "test",
      description: "",
    }));
    expect(selectedPatchOption(available, [], PatchLanguage.HebrewNiqqud)?.language).toBe(
      PatchLanguage.HebrewNiqqud
    );
    expect(patchOptionLabel(PatchLanguage.HebrewNiqqud)).toBe("Hebrew with nikud");
    expect(patchOptionLabel(PatchLanguage.Hebrew, languages)).toBe("Hebrew without nikud");
    expect(patchOptionLabel("")).toBe("");
  });

  test("the plain Hebrew label distinguishes niqqud when dubbing is also available", () => {
    const languages = [PatchLanguage.Hebrew, PatchLanguage.HebrewDub, PatchLanguage.HebrewNiqqud];
    expect(patchOptionLabel(PatchLanguage.Hebrew, languages)).toBe("Hebrew without nikud");
  });
});
