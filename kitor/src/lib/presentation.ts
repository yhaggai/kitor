import type { Platforms } from "@kitor/registry";
import type { RegistryArtwork } from "@kitor/registry/schema";
import type { BannerLayers, GameSummary } from "@kitor/ui";
import ageRatings from "@/data/game-age-ratings.json";
import bannerLayers from "@/data/game-banner-layers.json";
import banners from "@/data/game-banners.json";
import captures from "@/data/game-captures.json";
import galleries from "@/data/game-galleries.json";
import { gameCredits } from "@/lib/gameCredits";
import { gameDescription, gameReleaseDate } from "@/lib/gameDescriptions";
import { patchOptionLabel } from "@/lib/patchOptions";
import { getCatalogCovers, getCoverSrc } from "@/lib/utils";
import type { Game, PatchWithStatus } from "@/store/store";

const ratings: Record<string, GameSummary["ageRating"]> = ageRatings;

function platformDetails(entry: {
  platforms?: Platforms | null;
  supports_current_platform?: boolean;
}) {
  const { platforms } = entry;
  return {
    windowsOnly: !!platforms?.windows && !platforms.osx,
    supportsCurrentPlatform: entry.supports_current_platform,
  };
}

const classicTitles: Record<string, string> = {
  "monkey-se": "The Secret of Monkey Island — Classic",
  "monkey2-se": "Monkey Island 2: LeChuck's Revenge — Classic",
};

const screenshotsByGame: Record<string, GameSummary["screenshots"]> = { ...galleries, ...captures };

// Only apply crops to the exact artwork they were measured against. A newer signed
// banner can replace a bundled image without inheriting its old title or layout.
function gameBanner(id: string, remote?: RegistryArtwork["banner"]): GameSummary["banner"] {
  const banner = remote ?? (banners as Record<string, GameSummary["banner"]>)[id];
  const layout = (
    bannerLayers as Record<
      string,
      BannerLayers & {
        source: string;
        aspectRatio?: number;
      }
    >
  )[id];
  if (!layout || banner?.he !== layout.source) return banner;
  return { ...banner, layers: layout, aspectRatio: layout.aspectRatio ?? banner.aspectRatio };
}

function artwork({
  scummvm_id: id,
  artwork: remote,
  cover_url,
}: Game | PatchWithStatus | CatalogGame): Pick<
  GameSummary,
  "cover" | "covers" | "coverLanguage" | "banner" | "screenshots"
> {
  const covers = getCatalogCovers(id, remote?.covers);
  return {
    screenshots: remote?.screenshots ?? screenshotsByGame[id],
    banner: gameBanner(id, remote?.banner),
    cover: getCoverSrc(cover_url) ?? undefined,
    covers,
    coverLanguage: "he",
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
    ageRating: ratings[game.scummvm_id],
    translationBeta: game.translation_beta,
    searchTerms: `${game.scummvm_id} ${game.title} ${game.title_he ?? ""}`,
    title: classicTitles[game.scummvm_id] ?? game.title,
    titleHe: game.title_he ?? undefined,
    ...artwork(game),
    coverLanguage: patched ? "he" : "en",
    status: unhealthy
      ? "attention"
      : patched
        ? "ready"
        : game.has_available_patch
          ? "available"
          : "original",
    description: gameDescription(game.scummvm_id).description,
    author: gameDescription(game.scummvm_id).communityTranslation ? undefined : patch?.author,
    language: patch
      ? patchOptionLabel(
          patch.language,
          game.available_patches?.map((p) => p.language)
        )
      : undefined,
    version: installed?.version ?? patch?.version,
  };
}

// Discovery shows one card per game. The detail page still offers every compatible patch.
export function discoveryPatches(patches: PatchWithStatus[]): PatchWithStatus[] {
  const byGame = new Map<string, PatchWithStatus>();
  for (const patch of patches) {
    const current = byGame.get(patch.scummvm_id);
    if (!current || (patch.patch_installed && !current.patch_installed)) {
      byGame.set(patch.scummvm_id, patch);
    }
  }
  return Array.from(byGame.values());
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
    ageRating: ratings[patch.scummvm_id],
    translationBeta: patch.translation_beta,
    title: classicTitles[patch.scummvm_id] ?? patch.game_title,
    titleHe: patch.title_he ?? undefined,
    ...artwork(patch),
    status: patch.patch_installed ? "ready" : patch.game_installed ? "available" : "unowned",
    description: gameDescription(patch.scummvm_id).description,
    author: gameDescription(patch.scummvm_id).communityTranslation ? undefined : patch.author,
    version: patch.version,
    language: patchOptionLabel(patch.language),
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
  artwork?: RegistryArtwork;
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
    ageRating: ratings[game.scummvm_id],
    ...gameCredits(game.scummvm_id),
    addedOn: game.added_on,
    originalReleaseDate: gameReleaseDate(game.scummvm_id),
    searchTerms: `${game.scummvm_id} ${game.title} ${game.title_he ?? ""}`,
    title: game.title,
    titleHe: game.title_he ?? undefined,
    ...artwork(game),
    status: "original",
    description: gameDescription(game.scummvm_id).description,
  };
}
