import { type GameSummary, GameTile, useTranslation } from "@kitor/ui";
import { relatedGames } from "@/lib/relatedGames";

type Entry = { gameId: string; summary: GameSummary };

export default function RelatedGames({
  currentId,
  entries,
  onSelect,
}: {
  currentId?: string;
  entries: Entry[];
  onSelect: (id: string) => void;
}) {
  const { language } = useTranslation();
  const catalog = Array.from(
    new Map(
      entries.map(
        ({ gameId, summary }) =>
          [gameId, { ...summary, id: gameId, navigationId: summary.id }] as const
      )
    ).values()
  );
  const current = catalog.find((game) => game.id === currentId);
  const suggestions = current
    ? relatedGames(
        current,
        catalog.filter((game) => game.supportsCurrentPlatform !== false)
      )
    : [];
  if (!suggestions.length) return null;
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-xl font-semibold">
        {language === "he" ? "משחקים נוספים שאולי יעניינו אתכם" : "Games you might also like"}
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),9rem))] gap-4">
        {suggestions.map((game) => (
          <GameTile key={game.id} game={game} onOpen={() => onSelect(game.navigationId)} />
        ))}
      </div>
    </section>
  );
}
