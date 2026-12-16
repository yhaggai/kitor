import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { lockitBundle } from "./unity_assets.ts";
import { extractUnity } from "./unity_extract.ts";

export const root = import.meta.dirname;
export const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const fields = ["key", "english", "hebrew"] as const;
type Row = Record<(typeof fields)[number], string>;
type Context = { conversation_id: number };
type SourceIndex = {
  source_sha256: Record<string, string>;
  context: Record<string, Context[]>;
  unmapped_source_keys: string[];
  unresolved_localization_terms: { table: string; key: string }[];
};

export function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function readRows(): Row[] {
  return parseRows(readFileSync(join(root, "translations.csv"), "utf8"));
}

export function parseRows(input: string): Row[] {
  const records: string[][] = [];
  let record: string[] = [];
  // Consume one quoted or unquoted field and its delimiter, including quoted line breaks.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|$)/gy;
  while (field.lastIndex < input.length || record.length > 0) {
    const match = field.exec(input);
    if (!match) throw new Error("Malformed translation CSV");
    record.push(match[1]?.replaceAll('""', '"') ?? match[2]);
    if (match[3] !== ",") {
      records.push(record);
      record = [];
    }
  }
  if (records.shift()?.join(",") !== fields.join(",")) {
    throw new Error("Expected CSV columns key,english,hebrew");
  }
  const keys = new Set<string>();
  return records.map(([key, english, hebrew, ...extra]) => {
    if (!key || hebrew === undefined || extra.length || keys.has(key)) {
      throw new Error(`Malformed or duplicate translation key ${key}`);
    }
    keys.add(key);
    return { key, english, hebrew };
  });
}

const timeChoices: Record<string, [string, string]> = {
  "Dialogue Text/0x0100008900001D45": ["[Wait 1 hour.]", "[המתן שעה.]"],
  "Dialogue Text/0x0100008900001D3B": ["[Wait 15 minutes.]", "[המתן 15 דקות.]"],
  "Dialogue Text/0x0100008900001D40": ["[Wait 30 minutes.]", "[המתן 30 דקות.]"],
};

export function readIndex(): SourceIndex {
  return JSON.parse(readFileSync(join(root, "source-index.json"), "utf8"));
}

export function validate(rows: Row[], index: SourceIndex) {
  const errors: string[] = [];
  if (rows.length !== Object.keys(index.source_sha256).length) {
    errors.push("CSV source key inventory changed");
  }
  for (const { key, english, hebrew } of rows) {
    if (sha(english) !== index.source_sha256[key]) errors.push(`Changed English source: ${key}`);
    if (!hebrew) continue;
    const choice = timeChoices[key];
    const protectedText = choice ? hebrew.replaceAll(choice[1], choice[0]) : hebrew;
    for (const pattern of [/<[^>]+>/g, /\{[^{}]+\}/g, /\[[^\]]*\d[^\]]*\]/g, /\*/g]) {
      const tokens = (value: string) => JSON.stringify((value.match(pattern) ?? []).sort());
      if (tokens(english) !== tokens(protectedText))
        errors.push(`Protected token mismatch: ${key}`);
    }
    if (/[\u202a-\u202e\u2066-\u2069]/u.test(hebrew)) errors.push(`Manual bidi control: ${key}`);
    if (/\p{Script=Arabic}/u.test(hebrew)) errors.push(`Arabic in Hebrew text: ${key}`);
  }
  const translated = rows.filter((row) => row.hebrew).length;
  const report = {
    entries: rows.length,
    translated,
    remaining: rows.length - translated,
    source_words: rows.reduce((total, row) => total + (row.english.match(/\S+/gu)?.length ?? 0), 0),
    coverage_percent: Number(((100 * translated) / rows.length).toFixed(3)),
    unmapped_source_keys: index.unmapped_source_keys.length,
    unresolved_localization_terms: index.unresolved_localization_terms.length,
    errors,
    release_ready: false,
  };
  writeJson(join(root, "csv-validation.json"), report);
  if (errors.length) throw new Error(errors.slice(0, 20).join("\n"));
  return report;
}

function extract(data: string, expand: boolean) {
  const { english, index, actors } = extractUnity(data, sha);
  const rows = readRows();
  if (rows.some((row) => english[row.key] !== row.english)) {
    throw new Error("Existing source changed or was removed. An explicit migration is required.");
  }
  const keys = new Set(rows.map((row) => row.key));
  const added = Object.entries(english).filter(([key]) => !keys.has(key));
  if (added.length && !expand)
    throw new Error("Source build has additional keys. Use --expand-source to add them.");
  if (added.length) {
    const quote = (value: string) =>
      /[",\r\n]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
    const records = [
      fields.join(","),
      ...rows.map((row) => fields.map((name) => quote(row[name])).join(",")),
      ...added.map(([key, value]) => [quote(key), quote(value), ""].join(",")),
    ];
    writeFileSync(join(root, "translations.csv"), `${records.join("\r\n")}\r\n`);
  }
  writeJson(join(root, "source-index.json"), index);
  writeJson(join(root, "actors.json"), actors);
}

function resolveOutput(path: string): string {
  try {
    return realpathSync(path);
  } catch (error) {
    // A dangling symlink is an existing entry and must never be treated as a new path.
    if (
      (error as NodeJS.ErrnoException).code !== "ENOENT" ||
      lstatSync(path, { throwIfNoEntry: false })
    ) {
      throw error;
    }
    return join(resolveOutput(dirname(path)), basename(path));
  }
}

export function stagedBundlePath(data: string, output: string) {
  const destination = resolveOutput(resolve(output));
  const inside = relative(realpathSync(data), destination);
  if (!isAbsolute(inside) && inside !== ".." && !inside.startsWith(`..${sep}`)) {
    throw new Error("The raw bundle must be staged outside the source game");
  }
  return destination;
}

if (import.meta.main) {
  const {
    positionals: [command],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: {
      data: { type: "string" },
      "expand-source": { type: "boolean", default: false },
      conversation: { type: "string" },
      limit: { type: "string", default: "30" },
      output: { type: "string" },
    },
  });
  const data = resolve(
    values.data ??
      join(
        homedir(),
        "Library/Application Support/Steam/steamapps/common/Disco Elysium/disco.app/Contents/Resources/Data"
      )
  );
  if (command === "extract") extract(data, values["expand-source"]);
  const rows = readRows();
  const index = readIndex();
  if (command === "next") {
    const pending = rows
      .map((row) => ({ ...row, context: index.context[row.key] ?? [] }))
      .filter(
        (row) =>
          !row.hebrew &&
          (!values.conversation ||
            row.context.some((context) => context.conversation_id === Number(values.conversation)))
      );
    console.log(JSON.stringify(pending.slice(0, Number(values.limit)), null, 2));
  } else if (command === "build") {
    validate(rows, index);
    const source = join(data, "StreamingAssets/AssetBundles/OSX/lockits/arabic");
    const output = stagedBundlePath(data, values.output ?? join(root, "build/lockits/arabic"));
    mkdirSync(dirname(output), { recursive: true });
    const translations = Object.fromEntries(
      rows.filter((row) => row.hebrew).map((row) => [row.key, row.hebrew])
    );
    const fallback = Object.fromEntries(
      rows.filter((row) => !row.hebrew).map((row) => [row.key, row.english])
    );
    const temporary = lockitBundle(readFileSync(source), translations, fallback);
    writeFileSync(output, temporary);
    console.log(
      JSON.stringify({
        output,
        translated_keys: Object.keys(translations).length,
        sha256: sha(temporary),
      })
    );
  } else if (["extract", "validate", "status", "release-check"].includes(command)) {
    console.log(JSON.stringify(validate(rows, index)));
    if (command === "release-check")
      throw new Error("Release requires complete coverage and native verification.");
  } else {
    throw new Error("Expected extract, validate, status, next, build, or release-check");
  }
}
