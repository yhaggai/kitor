import { strict as assert } from "node:assert";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "unity-asset-reader";

type Fields = { fields: { title: string; value: string }[] };
type Dialogue = Fields & {
  id: number;
  outgoingLinks: unknown[];
  conditionsString: string;
  userScript: string;
};
type Database = {
  actors: (Fields & { id: number })[];
  conversations: (Fields & { id: number; dialogueEntries: Dialogue[] })[];
};
type Term = { Term: string; TermType: number; Languages: string[]; Languages_Touch: string[] };
export function* tables(bytes: Buffer) {
  for (const asset of load(bytes).assets()) {
    if (asset.type !== "MonoBehaviour") continue;
    const tree = asset.reader.readTypeTree();
    const source = tree.mSource as { mTerms: Term[] } | undefined;
    if (source)
      yield { reader: asset.reader, tree, name: String(tree.m_Name), terms: source.mTerms };
  }
}
export function isArabicTable(name: string) {
  return name === "GeneralLockitArabic" || name === "DialoguesLockitArabic";
}
function fields({ fields }: Fields) {
  return Object.fromEntries(fields.map(({ title, value }) => [title, value]));
}
export function extractUnity(data: string, sha: (s: string) => string) {
  function read(pattern: string) {
    const [path] = globSync(pattern, { cwd: data });
    assert(path, `Missing ${pattern}`);
    return readFileSync(join(data, path));
  }
  const bundle = load(read("StreamingAssets/aa/*/dialoguebundle*"));
  const asset = [...bundle.assets()].find((a) => a.type === "MonoBehaviour");
  assert(asset, "Missing dialogue database");
  const db = asset.reader.readTypeTree() as unknown as Database;
  const actors = Object.fromEntries(db.actors.map((a) => [a.id, fields(a)]));
  const english: Record<string, string> = Object.create(null);
  const extra: Record<string, string> = Object.create(null);
  type Context = Record<string, unknown> & { conversation_id: number };
  const context: Record<string, Context[]> = Object.create(null);
  const extraContext: typeof context = Object.create(null);
  for (const conversation of db.conversations) {
    const title = fields(conversation).Title ?? null;
    for (const entry of conversation.dialogueEntries) {
      const f = fields(entry);
      for (const [field, text] of Object.entries(f)) {
        const main = field === "Dialogue Text";
        if (!text || (!main && !/^(Alternate|tooltip)\d+$/.test(field))) continue;
        const key = `${field}/${f["Articy Id"]}`;
        const target = main ? english : extra;
        const contexts = main ? context : extraContext;
        assert(!(key in target) || target[key] === text, `Conflicting Articy ID ${key}`);
        target[key] = text;
        contexts[key] ??= [];
        contexts[key].push({
          conversation_id: conversation.id,
          conversation: title,
          entry_id: entry.id,
          speaker_id: f.Actor ?? null,
          speaker: actors[f.Actor]?.Name ?? null,
          addressee_id: f.Conversant ?? null,
          outgoing: entry.outgoingLinks,
          conditions: entry.conditionsString,
          script: entry.userScript,
        });
      }
    }
  }
  const missing: { table: string; key: string }[] = [];
  const mapped = new Set<string>();
  for (const { name, terms } of tables(read("StreamingAssets/AssetBundles/*/lockits/arabic"))) {
    if (!isArabicTable(name)) continue;
    for (const { Term: key, TermType, Languages } of terms) {
      if (TermType !== 0) continue;
      if (key in extra) {
        english[key] = extra[key];
        context[key] = extraContext[key];
      }
      if (name === "GeneralLockitArabic" && Languages[1]) {
        assert(
          !(key in english) || english[key] === Languages[1],
          `Conflicting translation ${key}`
        );
        english[key] = Languages[1];
      }
      if (key in english) mapped.add(key);
      else missing.push({ table: name, key });
    }
  }
  return {
    english,
    actors,
    index: {
      schema_version: 1,
      source_sha256: Object.fromEntries(
        Object.entries(english).map(([key, value]) => [key, sha(value)])
      ),
      context,
      unmapped_source_keys: Object.keys(english)
        .filter((key) => !mapped.has(key))
        .sort(),
      unresolved_localization_terms: missing,
      conversations: db.conversations.length,
    },
  };
}
