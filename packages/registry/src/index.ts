/** Game IDs used by the patch workspace and registry. */
export const GameId = {
  ChaosOnDeponia: "chaos-on-deponia",
  ChainsOfSatinav: "chains-of-satinav",
  Stasis: "stasis",
  AShortHike: "a-short-hike",
  BrokenSwordReforged: "broken-sword-reforged",
  DayOfTheTentacleRemastered: "day-of-the-tentacle-remastered",
  Deponia: "deponia",
  DiscoElysium: "disco-elysium",
  Drifter: "drifter",
  EthanCarter: "ethan-carter",
  FourLastThings: "four-last-things",
  FullThrottleRemastered: "full-throttle-remastered",
  GeminiRue: "gemini-rue",
  Gobliins2: "gob2",
  GrimFandangoRemastered: "grim-fandango-remastered",
  JennyLeClue: "jenny-leclue",
  JourneyDown1: "journey-down1",
  KathyRainDirectorsCut: "kathy-rain-dc",
  Kyrandia1CD: "kyra1-cd",
  LifeIsStrange: "life-is-strange",
  LittleMisfortune: "little-misfortune",
  Memoria: "memoria",
  MonkeyIslandSpecialEdition: "monkey-se",
  MonkeyIslandSpecialEditionNative: "monkey-se-native",
  MonkeyIsland2SpecialEdition: "monkey2-se",
  MonkeyIsland2SpecialEditionNative: "monkey2-se-native",
  Moomin: "moomin-midsummer-madness",
  Mutazione: "mutazione",
  NellyCootalot: "nelly-cootalot",
  OpenRoads: "open-roads",
  Owlboy: "owlboy",
  Oxenfree: "oxenfree",
  PajamaSam: "pajama",
  Portal2: "portal2",
  PoliceQuest1: "pq1",
  Runaway: "runaway",
  SheSeesRed: "she-sees-red",
  Shivah: "shivah",
  SilverPines: "silver-pines",
  SimonTheSorcerer25th: "simon1-25th",
  BeneathASteelSky: "sky",
  SpyFox: "spyfox",
  SpaceQuest1: "sq1",
  SpaceQuest1SCI: "sq1sci",
  SpaceQuest2: "sq2",
  SpaceQuest3: "sq3",
  SpaceQuest4: "sq4",
  SpaceQuest5: "sq5",
  SpaceQuest6: "sq6",
  StanleyParable: "stanley-parable",
  DayOfTheTentacle: "tentacle",
  TeslaEffect: "tesla-effect",
  TheFirstTree: "the-first-tree",
  TheLongestJourney: "tlj",
  Toonstruck: "toonstruck",
  TorinsPassage: "torin",
  Firewatch: "firewatch",
  FrogDetective1: "frog-detective-1",
  Primordia: "primordia",
  FranBow: "fran-bow",
  Truberbrook: "truberbrook",
  CurseOfMonkeyIsland: "curse-of-monkey-island",
  Unavowed: "unavowed",
  Undertale: "undertale",
} as const;
export type GameId = (typeof GameId)[keyof typeof GameId];

const knownGameIds: ReadonlySet<string> = new Set(Object.values(GameId));

/** Validate IDs discovered from registry JSON, paths, or CI inputs. */
export function isGameId(value: string): value is GameId {
  return knownGameIds.has(value);
}

/** Shared registry vocabulary. Wire values remain compatible with the Rust API. */
export const Platform = {
  Windows: "windows",
  MacOS: "osx",
  Linux: "linux",
} as const;
export type Platform = (typeof Platform)[keyof typeof Platform];

export const Tag = {
  Classic: "classic",
  Comedy: "comedy",
  Detective: "detective",
  Fantasy: "fantasy",
  Horror: "horror",
  HotKitor: "hot-kitor",
  Indie: "indie",
  Kids: "kids",
  Puzzle: "puzzle",
  SciFi: "sci-fi",
  Story: "story",
  Thriller: "thriller",
} as const;
export type Tag = (typeof Tag)[keyof typeof Tag];

export const Store = {
  Steam: "steam",
  Gog: "gog",
} as const;
export type Store = (typeof Store)[keyof typeof Store];

export const SourceType = {
  GitHub: "github",
  Bundled: "bundled",
  LocalPreview: "local-preview",
} as const;
export type SourceType = (typeof SourceType)[keyof typeof SourceType];

export const PatchLanguage = {
  Hebrew: "he",
  HebrewNiqqud: "he-x-nikud",
  HebrewDub: "he-x-dub",
} as const;
export type PatchLanguage = (typeof PatchLanguage)[keyof typeof PatchLanguage];

export const DetectionMode = { Patterns: "patterns", Layouts: "layouts" } as const;
export type DetectionMode = (typeof DetectionMode)[keyof typeof DetectionMode];
export const DetectionPathStyle = { Canonical: "canonical", Preserve: "preserve" } as const;
export type DetectionPathStyle = (typeof DetectionPathStyle)[keyof typeof DetectionPathStyle];
export const DetectionCheckKind = {
  Text: "text",
  Prefix: "prefix",
  Digest: "digest",
  Size: "size",
} as const;
export type DetectionCheckKind = (typeof DetectionCheckKind)[keyof typeof DetectionCheckKind];
export const DetectionDigest = { Sha256: "sha256", Md5: "md5" } as const;
export type DetectionDigest = (typeof DetectionDigest)[keyof typeof DetectionDigest];
export const TextNormalization = { Exact: "exact", TrimCrLf: "trim_crlf" } as const;
export type TextNormalization = (typeof TextNormalization)[keyof typeof TextNormalization];
export const DetectionEdition = { Classic: "classic", Remastered: "remastered" } as const;
export type DetectionEdition = (typeof DetectionEdition)[keyof typeof DetectionEdition];

export const LaunchMethod = { Executable: "executable", AppBundle: "app_bundle" } as const;
export type LaunchMethod = (typeof LaunchMethod)[keyof typeof LaunchMethod];
export const LaunchRoot = { GameDirectory: "game_directory", AppBundle: "app_bundle" } as const;
export type LaunchRoot = (typeof LaunchRoot)[keyof typeof LaunchRoot];
export const LaunchWorkingDirectory = {
  Root: "root",
  BundleParent: "bundle_parent",
  BundleResources: "bundle_resources",
} as const;
export type LaunchWorkingDirectory =
  (typeof LaunchWorkingDirectory)[keyof typeof LaunchWorkingDirectory];
export const NativePreparation = {
  GrimHebrewPreferences: "grim_hebrew_preferences",
  ComiHdHebrew: "comi_hd_hebrew",
} as const;
export type NativePreparation = (typeof NativePreparation)[keyof typeof NativePreparation];

export const BundledAdapter = {
  Tentacle: "tentacle",
} as const;
export type BundledAdapter = (typeof BundledAdapter)[keyof typeof BundledAdapter];

export const InstallTarget = {
  GameDirectory: "game_directory",
  DrifterUserData: "drifter_user_data",
} as const;
export type InstallTarget = (typeof InstallTarget)[keyof typeof InstallTarget];

export const LaunchPreparation = {
  KyrandiaSignature: "kyrandia_signature",
  TentacleClassic: "tentacle_classic",
} as const;
export type LaunchPreparation = (typeof LaunchPreparation)[keyof typeof LaunchPreparation];

export type Platforms = Partial<Record<Platform, boolean>>;
// Store-only discovery entries have no patch language or download source.
export const CatalogSourceType = { ...SourceType, Store: "store" } as const;
export type CatalogSourceType = (typeof CatalogSourceType)[keyof typeof CatalogSourceType];
