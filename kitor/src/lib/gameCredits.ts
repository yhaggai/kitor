import type { Studio } from "@kitor/ui";
import credits from "@/data/game-credits.json";

const studioCatalog: Record<string, Omit<Studio, "id">> = credits.studios;
const studios = new Map<string, Studio>(
  Object.entries(studioCatalog).map(([id, { name, logo, logoTone, emblem }]) => [
    id,
    { id, name, logo: logo ? `/studio-logos/${logo}` : undefined, logoTone, emblem },
  ])
);
const publishers = new Map([...studios.values()].map((studio) => [studio.name, studio]));
const games = new Map(Object.entries(credits.games));

function publisherCredit(name: string): Studio {
  const studio = publishers.get(name === "Revolution Software Ltd" ? "Revolution Software" : name);
  return studio ? { ...studio, name } : { id: name, name };
}

export function gameCredits(id: string) {
  const game = games.get(id);
  if (!game) return {};

  return {
    originalDevelopers: game.originalDevelopers.flatMap(
      (developer) => studios.get(developer) ?? []
    ),
    publishers: game.publishers.map(publisherCredit),
  };
}
