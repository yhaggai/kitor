import type { Tag } from "@kitor/registry";

/** Presentation data only. Native game and patch models stay in the desktop app. */
export type GameStatus = "ready" | "available" | "unowned" | "attention" | "original";
/** Percentages of the banner, measured from its physical left and top edges. */
export type BannerBox = { left: number; top: number; width: number; height: number };
export type BannerTitle = {
  src: string;
  placement: BannerBox;
  /** Bounds of the lettering in a legacy flattened image. */
  crop?: BannerBox;
  clip?: string;
};
export type BannerLayers = {
  background: string;
  he: BannerTitle;
  en: BannerTitle;
  /** Keep the title-free part of a legacy landscape, fading into this color. */
  fade?: { edge: "left" | "top"; from: number; to: number; color: string };
};
export type Collection = "library" | "discovery";
export type Studio = { id: string; name: string; logo?: string; logoOnDark?: boolean };
export type GameSummary = {
  id: string;
  title: string;
  titleHe?: string;
  originalDevelopers?: Studio[];
  publishers?: string[];
  cover?: string;
  coverLanguage?: "en" | "he";
  banner?: {
    en?: string;
    he?: string;
    logo?: string;
    logoHe?: string;
    layers?: BannerLayers;
    aspectRatio?: number;
  };
  covers?: Record<"en" | "he", { src: string; fallbackSrc?: string; title?: string }>;
  screenshots?: { src: string; alt?: string; sourceUrl?: string }[];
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
  translationBeta?: boolean;
  /** Date first added to the Kitor registry, in YYYY-MM-DD format. */
  addedOn?: string;
  /** Earliest known release, in YYYY, YYYY-MM, or YYYY-MM-DD format. */
  originalReleaseDate?: string;
};
