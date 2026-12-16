import type { Platforms } from "@kitor/registry";
import type { GameSummary } from "@kitor/ui";
import banners from "@/data/game-banners.json";
import captures from "@/data/game-captures.json";
import galleries from "@/data/game-galleries.json";
import { gameCredits } from "@/lib/gameCredits";
import { gameDescription, gameReleaseDate } from "@/lib/gameDescriptions";
import { patchOptionLabel } from "@/lib/patchOptions";
import { getCatalogCovers, getCoverSrc } from "@/lib/utils";
import type { Game, PatchWithStatus } from "@/store/store";

function platformDetails(entry: {
  platforms?: Platforms | null;
  supports_current_platform?: boolean;
}) {
  const { platforms } = entry;
  return {
    windowsOnly: !!platforms?.windows && !platforms.osx && !platforms.linux,
    supportsCurrentPlatform: entry.supports_current_platform,
  };
}

const classicTitles: Record<string, string> = {
  "monkey-se": "The Secret of Monkey Island — Classic",
  "monkey2-se": "Monkey Island 2: LeChuck's Revenge — Classic",
};

function coverLanguage(id: string, installed: boolean) {
  return ["truberbrook", "gemini-rue", "shivah", "unavowed", "broken-sword-reforged", "the-first-tree"].includes(id) && !installed ? "en" : "he";
}

const screenshotsByGame: Record<string, GameSummary["screenshots"]> = { ...galleries, ...captures };

function artwork(
  id: string,
  cover?: string
): Pick<GameSummary, "cover" | "covers" | "banner" | "screenshots"> {
  return {
    screenshots: screenshotsByGame[id],
    banner: (banners as Record<string, GameSummary["banner"]>)[id],
    cover: getCoverSrc(cover) ?? undefined,
    covers: getCatalogCovers(id),
  };
}

export function gameSummary(game: Game): GameSummary {
  const installed = game.installed_patches?.find((patch) => patch.status === "active");
  const patch =
    game.available_patches?.find((patch) => patch.language === installed?.language) ??
    game.available_patches?.[0];
  const unhealthy =
    game.health &&
    (game.health.game_status !== "present" ||
      ["damaged", "unverified"].includes(game.health.patch_status));
  const patched = game.health
    ? game.health.patch_status === "installed"
    : (game.is_patched ?? false);
  return {
    id: String(game.id),
    ...platformDetails(game),
    addedOn: game.added_on,
    ...gameCredits(game.scummvm_id),
    originalReleaseDate: gameReleaseDate(game.scummvm_id),
    tags: game.tags,
    translationBeta: game.translation_beta,
    searchTerms: `${game.scummvm_id} ${game.title} ${game.title_he ?? ""}`,
    title: classicTitles[game.scummvm_id] ?? game.title,
    titleHe: game.title_he ?? undefined,
    ...artwork(game.scummvm_id, game.cover_url),
    coverLanguage: coverLanguage(game.scummvm_id, patched),
    status: unhealthy
      ? "attention"
      : patched
        ? "ready"
        : game.has_available_patch
          ? "available"
          : "original",
    description: gameDescription(game.scummvm_id).description,
    author: gameDescription(game.scummvm_id).communityTranslation ? undefined : patch?.author,
    language: patch ? patchOptionLabel(patch.language, game.scummvm_id) : undefined,
    version: installed?.version ?? patch?.version,
  };
}

export function patchSummary(patch: PatchWithStatus): GameSummary {
  return {
    id: `${patch.scummvm_id}:${patch.language}:${patch.version}`,
    addedOn: patch.added_on,
    ...platformDetails(patch),
    ...gameCredits(patch.scummvm_id),
    originalReleaseDate: gameReleaseDate(patch.scummvm_id),
    searchTerms: `${patch.scummvm_id} ${patch.game_title} ${patch.title_he ?? ""} ${(patch.tags ?? []).join(" ")}`,
    tags: patch.tags ?? [],
    translationBeta: patch.translation_beta,
    title: classicTitles[patch.scummvm_id] ?? patch.game_title,
    titleHe: patch.title_he ?? undefined,
    ...artwork(patch.scummvm_id, patch.cover_url),
    coverLanguage: coverLanguage(patch.scummvm_id, !!patch.patch_installed),
    status: patch.patch_installed ? "ready" : patch.game_installed ? "available" : "unowned",
    description: gameDescription(patch.scummvm_id).description,
    author: gameDescription(patch.scummvm_id).communityTranslation ? undefined : patch.author,
    version: patch.version,
    language: patchOptionLabel(patch.language, patch.scummvm_id),
  };
}

export type CatalogGame = {
  translation_beta?: boolean;
  scummvm_id: string;
  tags?: GameSummary["tags"];
  added_on?: string;
  title: string;
  title_he: string | null;
  cover_url: string | null;
  steam_app_id: number;
  platforms?: Platforms | null;
  supports_current_platform?: boolean;
};

export function catalogGameSummary(game: CatalogGame): GameSummary {
  return {
    translationBeta: game.translation_beta,
    id: game.scummvm_id,
    ...platformDetails(game),
    tags: game.tags,
    ...gameCredits(game.scummvm_id),
    addedOn: game.added_on,
    originalReleaseDate: gameReleaseDate(game.scummvm_id),
    searchTerms: `${game.scummvm_id} ${game.title} ${game.title_he ?? ""}`,
    title: game.title,
    titleHe: game.title_he ?? undefined,
    ...artwork(game.scummvm_id, game.cover_url ?? undefined),
    coverLanguage: coverLanguage(game.scummvm_id, false),
    status: "original",
    description: gameDescription(game.scummvm_id).description,
  };
}
