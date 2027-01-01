import { useEffect, useState } from "react";
import { categoryLabel, type GameCategory, orderedCategories } from "./categories";
import { useTranslation } from "./i18n";
import type { Collection, GameSummary } from "./types";

export type AgeComparison = "atMost" | "atLeast";

function gameAge(game: GameSummary): number | undefined {
  const age = game.ageRating?.age;
  if (!age) return undefined;
  return age === "E" ? 0 : Number.parseInt(age);
}

export function useCollectionFilters(
  games: GameSummary[],
  collection: Collection,
  navigationResetKey?: number
) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [tags, setTags] = useState<GameCategory[]>([]);
  const [ageLimit, setAgeLimit] = useState<number>();
  const [comparison, setComparison] = useState<AgeComparison>("atMost");

  function clearAge() {
    setAgeLimit(undefined);
    setComparison("atMost");
  }

  const availableTags = orderedCategories(games);

  function clearFilters() {
    setQuery("");
    setFilter("all");
    setTags([]);
    clearAge();
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: Navigation explicitly resets the search.
  useEffect(() => {
    setQuery("");
  }, [navigationResetKey]);

  function toggleTag(tag: GameCategory) {
    setTags((current) =>
      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]
    );
  }

  const searchTerm = query.trim().toLowerCase();
  const hasRatings = games.some((game) => game.ageRating);
  const inStatus = (game: GameSummary, status: string) =>
    status === "compatible"
      ? game.supportsCurrentPlatform !== false
      : status === "all" || game.status === status;
  const filters = [
    { id: "all", label: t("All games") },
    ...(collection === "discovery"
      ? [{ id: "compatible", label: t("Compatible with this device") }]
      : []),
    { id: "ready", label: t("Translation installed") },
    { id: "available", label: t("Translation available") },
  ].map((option) => ({
    ...option,
    count: games.filter((game) => inStatus(game, option.id)).length,
  }));
  const activeFilter = filters.find(({ id }) => id !== "all" && id === filter);

  const matches = games.filter((game) => {
    if (!inStatus(game, filter)) return false;
    if (tags.length && !tags.some((tag) => game.tags?.includes(tag))) return false;
    if (ageLimit !== undefined) {
      const age = gameAge(game);
      if (age === undefined) return false;
      const difference = age - ageLimit;
      if (comparison === "atMost" && difference > 0) return false;
      if (comparison === "atLeast" && difference < 0) return false;
    }
    if (!searchTerm) return true;
    const fields = [
      game.title,
      game.author,
      game.language,
      game.searchTerms,
      ...(game.originalDevelopers ?? []).map((studio) => studio.name),
      ...(game.tags ?? []).map((tag) => `${tag} ${t(categoryLabel(tag))}`),
    ];
    return fields.join(" ").toLowerCase().includes(searchTerm);
  });

  return {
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
    clearTags: () => setTags([]),
    clearFilters,
    matches,
    isBrowsingHome:
      collection === "discovery" && !searchTerm && !tags.length && ageLimit === undefined,
  };
}
