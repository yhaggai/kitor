// Mutation tests need an entry with tags, supported builds and native launch commands.
export function undertale<T extends { games: { scummvm_id: string }[] }>(
  registry: T
): T["games"][number] {
  const game = registry.games.find((entry) => entry.scummvm_id === "undertale");
  if (!game) throw new Error("Missing Undertale registry fixture");
  return game;
}
