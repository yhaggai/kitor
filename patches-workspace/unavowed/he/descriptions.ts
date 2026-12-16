import fs from "node:fs";
import { wrapLogical } from "./subtitles.ts";

type Row = { id: string; kind: string; english: string };
type Ref = { id: string; symbol: string | null; method: string | null };

// Scope layout by the source's display context. SCOM relocation neighbors
// are hints. Explicit ranges cover known description and conversation tables.
export const actionWidth = 600;
export function descriptionKeys(rows: Row[]) {
  const actions = new Set<string>();
  const actionIds = new Set<string>();
  const candidates = new Set<string>();
  for (const line of fs.readFileSync("script-uses.jsonl", "utf8").trim().split("\n")) {
    const { id, symbol, method }: Ref = JSON.parse(line);
    // lblActionText is 635 x 18. An AGS break hides the rest of the text.
    if (
      /^(Hotspot|Object)::(get_ID|[ho]CreateDesc)/.test(method ?? "") ||
      /^lookAt_/.test(symbol ?? "")
    )
      actionIds.add(id);
    if (
      /^(lookAt_|lookAtKalash$|thisDisplay$|Character::GSay|Display$)/.test(symbol ?? "") ||
      /^(BGconv::convSetup|Hotspot::hCreateDesc|Hotspot::get_ID|Object::oCreateDesc|Object::get_ID|Character::isInPartySay)/.test(
        method ?? ""
      )
    )
      candidates.add(id);
  }
  const keys = new Set<string>();
  const excluded = new Set<string>();
  for (const { id, kind, english } of rows) {
    if (kind !== "script") {
      excluded.add(english);
      continue;
    }
    const n = Number(id.split(".")[2]);
    const table =
      id.startsWith("game28.dta.") &&
      ((n >= 4657545 && n <= 4663320) ||
        (n >= 4890883 && n <= 4894300) ||
        (n >= 6120846 && n <= 6130238) ||
        (n >= 5560358 && n <= 5560501) ||
        n === 4827294);
    const room =
      (id.startsWith("room30.crm.") && n >= 227427 && n <= 228253) || id === "room60.crm.728637";
    if (actionIds.has(id) && !english.startsWith("&")) actions.add(english);
    if (table || room || candidates.has(id)) keys.add(english);
  }
  for (const key of excluded) keys.delete(key);
  for (const key of actions) if (!keys.has(key)) actions.delete(key);
  return { keys, actions };
}
export function descriptionWidth(text: string, measure: (s: string) => number) {
  return (
    measure(text.replaceAll("%s", "").replaceAll("%d", "2147483647")) +
    150 * (text.match(/%s/g)?.length ?? 0)
  );
}
export function layoutDescription(text: string, measure: (s: string) => number) {
  return wrapLogical(text, (s) => descriptionWidth(s, measure), 340);
}
