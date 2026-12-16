import assert from "node:assert/strict";
import fs from "node:fs";

type Row = { id: string; kind: string; english: string };
type Reference = { id: string; symbol: string | null; method: string | null };

// These classifications apply to this archive only. The builder pins its hash.
// The same English key can be referenced by several script modules.
function reason(text: string) {
  if (/^\$SAVEGAMEDIR\$\//.test(text) || text === "scrnshot.pcx") return "file path";
  if (/^\$[A-Za-z]+[A-Za-z_0-9]*$/.test(text)) return "substitution token";
  if (
    /^(?:popUpInteract|OverrideII|PxPos|PxView|PxLoop|ImportantX|ImportantY|propInstantUse|isExit|isCharacter)$/.test(
      text
    )
  )
    return "AGS property";
  if (/^(?:cement|wood|rug|dirt|grass|metal|loop)$/.test(text)) return "audio or animation setting";
  if (
    /^(?:RED:|GREEN:|BLUE:|Saturation:|Luminocity:|Original position:|Position adjust:|State:|storyPoint =|Roof code:|Alley code:|China:|Muse:|Krust |Jordon |Harrison |General |Galene |Robin |Dragon |unabugged)/.test(
      text
    )
  )
    return "debug panel or state log";
  if (
    /^(?:wendy|supereve|griff|shit|fuck|piss|asshole|donkey|bitch|bastard|eli|vicki|logan|mandana|melkhiresa|kaykay)$/.test(
      text
    )
  )
    return "input comparison";
  if (/^(?:Dave|Janet)$/.test(text)) return "default name data";
  if (/^(?:BLANK!|Placeholder:\[\[ |END|<img>|A|d|i)$/.test(text))
    return "placeholder or script sentinel";
  if (/^(?:v2\.0\.0|[\da-f]{64}|\d+)$/.test(text)) return "version, numeric data or hash";
  if (!/[a-z]/i.test(text.replace(/%[dsc]/g, ""))) return "format or punctuation";
  return undefined;
}

export function checkScriptExclusions(inventory: Row[], unmatched: Row[]) {
  const source = new Map(inventory.map((r) => [r.id, r]));
  const refs: Reference[] = fs
    .readFileSync("script-uses.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const excluded = new Map(
    unmatched.filter((r) => r.kind === "script").map((r) => [r.id, r.english])
  );
  const protectedKeys = new Map<string, string>();
  let displayNeighbors = 0;
  for (const { id, symbol, method } of refs) {
    const row = source.get(id);
    if (!row || row.kind !== "script") continue;
    if (symbol === "Game::DoOnceOnly^1" || symbol === "cheevoSet")
      protectedKeys.set(row.english, symbol);
    if (
      /^(?:Hotspot::hCreateDesc|Hotspot::get_ID|Object::oCreateDesc|Object::get_ID)/.test(
        method ?? ""
      ) ||
      /^(?:Display|thisDisplay|Overlay::CreateTextual\^106)$/.test(symbol ?? "")
    ) {
      assert(!excluded.has(id), "Missing possible display string " + id);
      displayNeighbors++;
    }
  }
  const categories: Record<string, string[]> = {};
  for (const [id, text] of excluded) {
    const category = protectedKeys.get(text) ?? reason(text);
    assert(category, "Review script string " + id + " " + text);
    categories[category] ??= [];
    categories[category].push(id);
  }
  const summary = {
    displayNeighbors,
    occurrences: excluded.size,
    unique: new Set(excluded.values()).size,
  };
  fs.writeFileSync(
    "evidence/script-exclusions.json",
    JSON.stringify({ summary, categories }, null, 2) + "\n"
  );
  return summary;
}
