import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, Grid2X2, Layers, ListFilter, Search, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { categoryEmoji, categoryLabel, orderedCategories } from "../categories";
import { Button } from "../components/Button";
import menuStyles from "../components/CollectionMenu.module.css";
import { FilterDropdown, SingleFilterDropdown } from "../components/FilterDropdown";
import filterStyles from "../components/FilterDropdown.module.css";
import { type GameSortOrder, sortGamesByRelease } from "../components/GameSort";
import { GameTile } from "../components/GameTile";
import typographyStyles from "../components/Typography.module.css";
import { useTranslation } from "../i18n";
import type { Collection, GameSummary, Studio } from "../types";
import { type AgeComparison, useCollectionFilters } from "../useCollectionFilters";
import { CategoryRow } from "./CategoryRow";
import styles from "./CollectionView.module.css";

const HOME_VIEW_STORAGE_KEY = "kitor-home-view";

type HomeView = "categories" | "grid" | "publishers" | "studios" | "years";

function MenuOption({
  value,
  disabled,
  children,
}: {
  value: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Dropdown.RadioItem
      data-collection-option
      className={menuStyles.collectionOption}
      value={value}
      disabled={disabled}
    >
      <Dropdown.ItemIndicator>
        <Check size={15} aria-hidden="true" />
      </Dropdown.ItemIndicator>
      <span>{children}</span>
    </Dropdown.RadioItem>
  );
}

const LAST_GROUPING_KEY = "kitor-last-grouping";

function readGrouping(view: string | null | undefined) {
  return view === "publishers" || view === "studios" || view === "years" ? view : "categories";
}

function readHomeView(): HomeView {
  try {
    const view = globalThis.localStorage?.getItem(HOME_VIEW_STORAGE_KEY);
    return view === "grid" ? view : readGrouping(view);
  } catch {
    return "categories";
  }
}

export function matchingRecentGames(recent: GameSummary[], matches: GameSummary[]) {
  const ids = new Set(matches.map((game) => game.id));
  return recent.filter((game) => ids.has(game.id));
}

export function CollectionView({
  collection,
  navigationResetKey,
  games,
  recentGames = [],
  loading = false,
  error,
  onRetry,
  onOpen,
  toolbar,
  feedback,
}: {
  collection: Collection;
  navigationResetKey?: number;
  games: GameSummary[];
  recentGames?: GameSummary[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpen: (game: GameSummary, element: HTMLButtonElement) => void;
  toolbar?: ReactNode;
  feedback?: ReactNode;
}) {
  const { t, language } = useTranslation();
  const direction = language === "he" ? "rtl" : "ltr";
  const {
    query,
    setQuery,
    filter,
    setFilter,
    filters,
    activeFilter,
    tags,
    availableTags,
    ageLimit,
    setAgeLimit,
    comparison,
    setComparison,
    hasRatings,
    clearAge,

    toggleTag,
    clearTags,
    clearFilters,
    matches,
    isBrowsingHome,
  } = useCollectionFilters(games, collection, navigationResetKey);
  const comparisons: Record<AgeComparison, string> = {
    atMost: `≤ ${t("At most")}`,
    atLeast: `≥ ${t("At least")}`,
  };
  const [homeSort, setHomeSort] = useState<GameSortOrder>("default");
  const isHome = collection === "discovery";
  const [homeView, setHomeView] = useState(readHomeView);
  const [lastGrouping, setLastGrouping] = useState(() => {
    if (homeView !== "grid") return homeView;
    try {
      return readGrouping(globalThis.localStorage?.getItem(LAST_GROUPING_KEY));
    } catch {
      return "categories";
    }
  });
  const toggleLabel = homeView === "grid" ? t("Show grouped games") : t("Show all games");
  const showCategories = isBrowsingHome && homeView === "categories";
  const byPublisher = homeView === "publishers";
  const showStudios = isBrowsingHome && (byPublisher || homeView === "studios");
  const creditKey = byPublisher ? "publishers" : "originalDevelopers";
  const showYears = isBrowsingHome && homeView === "years";

  function changeHomeView(view: HomeView) {
    setHomeView(view);
    if (view !== "grid") setLastGrouping(view);
    try {
      globalThis.localStorage?.setItem(HOME_VIEW_STORAGE_KEY, view);
      if (view !== "grid") globalThis.localStorage?.setItem(LAST_GROUPING_KEY, view);
    } catch {
      // Switching views still works when persistent storage is unavailable.
    }
  }

  const visibleRecent =
    showCategories && recentGames.length ? matchingRecentGames(recentGames, matches) : [];
  const categories = showCategories ? orderedCategories(matches) : [];
  const studios = new Map<string, { studio: Studio; games: GameSummary[] }>();
  if (showStudios) {
    for (const game of matches) {
      const credits = new Map(game[creditKey]?.map((studio) => [studio.id, studio]));
      for (const studio of credits.values()) {
        const row = studios.get(studio.id);
        if (row) row.games.push(game);
        else studios.set(studio.id, { studio, games: [game] });
      }
    }
  }
  const studioRows = [...studios.values()].sort((a, b) =>
    a.studio.name.localeCompare(b.studio.name)
  );
  const years = new Map<string, GameSummary[]>();
  const undated: GameSummary[] = [];
  if (showYears) {
    for (const game of matches) {
      const year = game.originalReleaseDate?.slice(0, 4);
      if (!year) {
        undated.push(game);
        continue;
      }
      const row = years.get(year);
      if (row) row.push(game);
      else years.set(year, [game]);
    }
  }
  const yearRows = [...years.entries()].sort(([a], [b]) =>
    homeSort === "release-oldest" ? a.localeCompare(b) : b.localeCompare(a)
  );
  const ungrouped = matches.filter((game) =>
    showStudios ? !game[creditKey]?.length : !game.tags?.length
  );

  return (
    <section data-collection aria-label={collection === "library" ? t("My Games") : t("Home")}>
      <header className={styles.pageHeader}>
        <div>
          <p data-eyebrow className={typographyStyles.eyebrow}>
            {t("YOUR NEXT ADVENTURE")}
          </p>
          <h1>{collection === "library" ? t("My Games") : t("Home")}</h1>
          <p>
            {collection === "library"
              ? t("A little adventure awaits.")
              : t("Familiar worlds. A whole new language.")}
          </p>
        </div>
        {toolbar}
      </header>
      <div className={styles.collectionControls}>
        <div className={styles.toolbar}>
          <label className={styles.searchField}>
            <Search size={19} />
            <span className={typographyStyles.srOnly}>{t("Search games")}</span>
            <input
              type="search"
              placeholder={t("Search your next adventure…")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
              }}
            />
          </label>
          {isHome ? (
            <div className={styles.collectionMenuActions}>
              <button
                type="button"
                className={styles.collectionMenuTrigger}
                disabled={!isBrowsingHome}
                aria-label={toggleLabel}
                title={toggleLabel}
                onClick={() => changeHomeView(homeView === "grid" ? lastGrouping : "grid")}
              >
                {homeView === "grid" ? (
                  <Layers size={17} aria-hidden="true" />
                ) : (
                  <Grid2X2 size={17} aria-hidden="true" />
                )}
              </button>
              <Dropdown.Root dir={direction} modal={false}>
                <Dropdown.Trigger
                  className={styles.collectionMenuTrigger}
                  aria-label={t("Filter games")}
                  title={t("Filter games")}
                  data-filtered={filter !== "all" || undefined}
                >
                  <ListFilter size={17} aria-hidden="true" />
                </Dropdown.Trigger>
                <Dropdown.Content
                  data-collection-menu
                  className={menuStyles.collectionMenu}
                  align="end"
                  sideOffset={6}
                >
                  <Dropdown.RadioGroup
                    aria-label={t("Translation status")}
                    value={filter}
                    onValueChange={setFilter}
                  >
                    <Dropdown.Label className={menuStyles.collectionMenuLabel}>
                      {t("Translation status")}
                    </Dropdown.Label>
                    {filters.map(({ id, label, count }) => (
                      <MenuOption key={id} value={id}>
                        {label} ({count})
                      </MenuOption>
                    ))}
                  </Dropdown.RadioGroup>
                </Dropdown.Content>
              </Dropdown.Root>
              <Dropdown.Root dir={direction} modal={false}>
                <Dropdown.Trigger
                  className={styles.collectionMenuTrigger}
                  aria-label={t("Display options")}
                  title={t("Display options")}
                >
                  <SlidersHorizontal size={17} aria-hidden="true" />
                </Dropdown.Trigger>
                <Dropdown.Content
                  data-collection-menu
                  className={menuStyles.collectionMenu}
                  align="end"
                  sideOffset={6}
                >
                  <Dropdown.RadioGroup
                    aria-label={t("Grouping")}
                    value={isBrowsingHome ? homeView : "grid"}
                    onValueChange={(value) => changeHomeView(value as HomeView)}
                  >
                    <Dropdown.Label className={menuStyles.collectionMenuLabel}>
                      {t("Grouping")}
                    </Dropdown.Label>
                    <MenuOption value="categories" disabled={!isBrowsingHome}>
                      {t("Categories")}
                    </MenuOption>
                    <MenuOption value="studios" disabled={!isBrowsingHome}>
                      {t("Studios")}
                    </MenuOption>
                    <MenuOption value="publishers" disabled={!isBrowsingHome}>
                      {t("Group by publisher")}
                    </MenuOption>
                    <MenuOption value="years" disabled={!isBrowsingHome}>
                      {t("Release year")}
                    </MenuOption>
                    <MenuOption value="grid" disabled={!isBrowsingHome}>
                      {t("No grouping")}
                    </MenuOption>
                  </Dropdown.RadioGroup>
                  <Dropdown.Separator className={menuStyles.collectionMenuSeparator} />
                  <Dropdown.RadioGroup
                    aria-label={t("Ordering")}
                    value={homeSort}
                    onValueChange={(value) => {
                      setHomeSort(value as GameSortOrder);
                    }}
                  >
                    <Dropdown.Label className={menuStyles.collectionMenuLabel}>
                      {t("Ordering")}
                    </Dropdown.Label>
                    <MenuOption value="default">{t("Default order")}</MenuOption>
                    <MenuOption value="release-newest">
                      {t("Release date (newest first)")}
                    </MenuOption>
                    <MenuOption value="release-oldest">
                      {t("Release date (oldest first)")}
                    </MenuOption>
                  </Dropdown.RadioGroup>
                </Dropdown.Content>
              </Dropdown.Root>
            </div>
          ) : (
            <select
              className={styles.gameFilter}
              aria-label={t("Filter games")}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              {filters.map(({ id, label, count }) => (
                <option key={id} value={id}>
                  {label} ({count})
                </option>
              ))}
            </select>
          )}
        </div>
        <div className={filterStyles.filterBar}>
          <FilterDropdown
            label={t("Tags")}
            options={availableTags}
            selected={tags}
            optionLabel={(tag) => t(categoryLabel(tag))}
            icon={(tag) => categoryEmoji[tag]}
            summary={t("contains any")}
            countLabel={t("{0} tags", [tags.length])}
            onToggle={toggleTag}
            onClear={clearTags}
          />
          {(hasRatings || ageLimit !== undefined) && (
            <div className={filterStyles.filterControl}>
              <span className={filterStyles.ageLabel}>{t("Age rating")}</span>
              <SingleFilterDropdown
                label={t("Comparison")}
                value={comparison}
                options={Object.entries(comparisons)}
                onChange={(value) => setComparison(value as AgeComparison)}
              />
              <SingleFilterDropdown
                label={t("Age rating")}
                value={String(ageLimit ?? "")}
                options={[
                  ["", t("Any age")],
                  ["0", t("Everyone")],
                  ...Array.from({ length: 18 }, (_, index) => {
                    const age = String(index + 1);
                    return [age, age] as const;
                  }),
                ]}
                onChange={(value) => {
                  if (value === "") clearAge();
                  else setAgeLimit(Number(value));
                }}
              />
              {ageLimit !== undefined && (
                <button
                  type="button"
                  aria-label={t("Remove filter: {0}", [t("Age rating")])}
                  onClick={clearAge}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          {(query || activeFilter || tags.length > 0 || ageLimit !== undefined) && (
            <button type="button" onClick={clearFilters}>
              {t("Clear filters")}
            </button>
          )}
        </div>
        {isHome && activeFilter && (
          <button
            className={styles.collectionFilterChip}
            type="button"
            aria-label={t("Remove filter: {0}", [activeFilter.label])}
            onClick={() => setFilter("all")}
          >
            {activeFilter.label}
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {feedback}
      {loading ? (
        <output className={styles.empty} style={{ display: "block" }}>
          {t("Loading your adventures…")}{" "}
        </output>
      ) : error ? (
        <div className={styles.empty} role="alert">
          <h2>{t("Couldn’t load games")}</h2>
          <p>{error}</p>
          {onRetry && <Button onClick={onRetry}>{t("Try again")}</Button>}
        </div>
      ) : matches.length ? (
        <>
          <output className={typographyStyles.srOnly}>
            {matches.length} {t("games")}
          </output>
          {showCategories || showStudios || showYears ? (
            <div className={styles.categoryRows} key={navigationResetKey}>
              {visibleRecent.length > 0 && (
                <CategoryRow
                  title={t("Recently Played")}
                  games={visibleRecent}
                  onOpen={onOpen}
                  sortOrder="default"
                />
              )}
              {categories.map((id) => (
                <CategoryRow
                  key={id}
                  category={id}
                  title={t(categoryLabel(id))}
                  games={matches.filter((game) => game.tags?.includes(id))}
                  onOpen={onOpen}
                  sortOrder="default"
                />
              ))}
              {studioRows.map(({ studio, games: studioGames }) => (
                <CategoryRow
                  key={studio.id}
                  title={studio.name}
                  studio={studio}
                  games={studioGames}
                  onOpen={onOpen}
                  sortOrder={homeSort}
                />
              ))}
              {yearRows.map(([year, yearGames]) => (
                <CategoryRow
                  key={year}
                  title={year}
                  games={yearGames}
                  onOpen={onOpen}
                  sortOrder={homeSort}
                />
              ))}
              {showYears && undated.length > 0 && (
                <CategoryRow
                  title={t("Unknown release year")}
                  games={undated}
                  onOpen={onOpen}
                  sortOrder={homeSort}
                />
              )}
              {!showYears && ungrouped.length > 0 && (
                <CategoryRow
                  title={t(
                    showStudios
                      ? byPublisher
                        ? "Uncredited publishers"
                        : "Uncredited developers"
                      : categories.length
                        ? "Other games"
                        : "All games"
                  )}
                  games={ungrouped}
                  onOpen={onOpen}
                  sortOrder={showStudios ? homeSort : "default"}
                />
              )}
            </div>
          ) : (
            <div data-game-grid className={styles.gameGrid}>
              {sortGamesByRelease(matches, isHome ? homeSort : "default").map((game) => (
                <GameTile
                  key={game.id}
                  game={game}
                  onOpen={onOpen}
                  showStatus={!isHome}
                  showBeta={isHome && game.translationBeta}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className={styles.empty}>
          <h2>{games.length ? t("No matching adventures") : t("Your collection starts here")}</h2>
          <p>
            {games.length
              ? t("Try a different title or filter.")
              : t("Add a game to start your next adventure.")}
          </p>
        </div>
      )}
    </section>
  );
}
