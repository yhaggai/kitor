import { isDescriptionText } from "../../kitor/src/lib/descriptionFeedSchema";

export function validateDescriptions(
  games: readonly { scummvm_id: string }[],
  descriptions: Record<string, { description?: unknown; descriptionEn?: unknown }>
) {
  const missing: string[] = [];
  for (const { scummvm_id: id } of games) {
    const entry = descriptions[id];
    for (const [language, value] of [
      ["Hebrew", entry?.description],
      ["English", entry?.descriptionEn],
    ]) {
      if (!isDescriptionText(value)) missing.push(`${id}: ${language}`);
    }
  }
  if (missing.length) {
    throw new Error(
      `Missing or invalid descriptions in kitor/src/data/game-descriptions.he.json:\n${missing.join("\n")}`
    );
  }
}
