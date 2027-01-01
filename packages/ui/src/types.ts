import type { Tag } from "@kitor/registry";
import type { BannerData } from "./components/BannerArtwork";

/** Presentation data only. Native game and patch models stay in the desktop app. */
export type GameStatus = "ready" | "available" | "unowned" | "attention" | "original";
export type { BannerBox, BannerLayers } from "./components/BannerArtwork";
export type Collection = "library" | "discovery";
export type Studio = {
  id: string;
  name: string;
  logo?: string;
  logoTone?: string;
  emblem?: boolean;
};
export type GameSummary = {
  id: string;
  title: string;
  titleHe?: string;
  originalDevelopers?: Studio[];
  publishers?: Studio[];
  cover?: string;
  coverLanguage?: "en" | "he";
  banner?: BannerData;
  covers?: Record<"en" | "he", { src: string; fallbackSrc?: string; title?: string }>;
  screenshots?: { src: string; alt?: string; altHe?: string; sourceUrl?: string }[];
  description?: string;
  searchTerms?: string;
  windowsOnly?: boolean;
  supportsCurrentPlatform?: boolean;
  status: GameStatus;
  language?: string;
  author?: string;
  version?: string;
  /** Registry keywords. A game may belong to more than one category. */
  tags?: Tag[];
  ageRating?: {
    age: string;
    source: string;
    url: string;
    scope?: string;
    content?: { en: string; he: string; source?: string; url?: string };
  };
  translationBeta?: boolean;
  /** Date first added to the Kitor registry, in YYYY-MM-DD format. */
  addedOn?: string;
  /** Earliest known release, in YYYY, YYYY-MM, or YYYY-MM-DD format. */
  originalReleaseDate?: string;
};
