/** Allow translation-only CI only for reviewed text edits and matching checksums. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// biome-ignore lint/suspicious/noExplicitAny: JSON structures are checked by each validator.
type Json = any;
const HEADER = ["Character", "ID", "File", "Context", "English", "Hebrew"];
const EDITORIAL_HEADER = [
  "stable_id",
  "path",
  "category",
  "scene",
  "speaker",
  "en",
  "he_unpointed",
  "he_pointed",
];
const control = /\{[^}]*\}|<[^>]*>|%[sdif]/gu;
const decode = (data: Uint8Array): string => new TextDecoder("utf-8", { fatal: true }).decode(data);
const stable = (value: Json): string =>
  JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item
  );
const equal = (a: Json, b: Json): boolean => stable(a) === stable(b);
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export function checkText(previous: string, current: string): void {
  if (
    previous !== current &&
    ((previous.trim() && !current.trim()) ||
      current.includes("\0") ||
      !equal(
        [...previous.matchAll(control)].map((match) => match[0]).sort(),
        [...current.matchAll(control)].map((match) => match[0]).sort()
      ))
  ) {
    throw new Error("Invalid translation text or changed formatting tokens");
  }
}

export function csvRows(data: Uint8Array, bom = false): string[][] {
  let input = decode(data);
  if (bom && input.startsWith("\uFEFF")) input = input.slice(1);
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false,
    active = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    active = true;
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else field += char;
    } else if (char === ",") {
      row.push(field);
      field = "";
      closed = false;
    } else if (char === "\n" || char === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      closed = false;
      active = false;
      if (char === "\r" && input[i + 1] === "\n") i++;
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (closed) throw new Error("Invalid CSV quoting");
    else field += char;
  }
  if (quoted) throw new Error("Unclosed CSV quote");
  if (active || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// Scan object keys before JSON.parse: JSON.parse silently accepts duplicate keys.
export function parseJson(data: Uint8Array | string): Json {
  const source = typeof data === "string" ? data : decode(data);
  let index = 0;
  const whitespace = () => {
    while (/\s/u.test(source[index] ?? "") && index < source.length) index++;
  };
  const string = (): string => {
    const start = index++;
    while (index < source.length) {
      if (source[index] === "\\") {
        index += 2;
        continue;
      }
      if (source[index++] === '"') return JSON.parse(source.slice(start, index));
    }
    throw new Error("Unterminated JSON string");
  };
  const value = (): void => {
    whitespace();
    if (source[index] === "{") {
      index++;
      whitespace();
      const keys = new Set<string>();
      while (source[index] !== "}" && index < source.length) {
        if (source[index] !== '"') throw new Error("Invalid JSON object");
        const key = string();
        if (keys.has(key)) throw new Error("Duplicate JSON keys");
        keys.add(key);
        whitespace();
        if (source[index++] !== ":") throw new Error("Invalid JSON object");
        value();
        whitespace();
        if (source[index] !== ",") break;
        index++;
        whitespace();
      }
      if (source[index++] !== "}") throw new Error("Invalid JSON object");
    } else if (source[index] === "[") {
      index++;
      whitespace();
      while (source[index] !== "]" && index < source.length) {
        value();
        whitespace();
        if (source[index] !== ",") break;
        index++;
      }
      if (source[index++] !== "]") throw new Error("Invalid JSON array");
    } else if (source[index] === '"') string();
    else {
      const match = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/u.exec(
        source.slice(index)
      );
      if (!match) throw new Error("Invalid JSON value");
      index += match[0].length;
    }
  };
  value();
  whitespace();
  if (index !== source.length) throw new Error("Trailing JSON content");
  return JSON.parse(source);
}

export function validateCsv(before: Uint8Array, after: Uint8Array): boolean {
  const old = csvRows(before),
    next = csvRows(after);
  if (
    !old.length ||
    !equal(old[0], HEADER) ||
    !equal(old.slice(0, 3), next.slice(0, 3)) ||
    old.length !== next.length
  )
    return false;
  for (let i = 3; i < old.length; i++) {
    if (
      old[i].length !== 6 ||
      next[i].length !== 6 ||
      !equal(old[i].slice(0, 5), next[i].slice(0, 5))
    )
      return false;
    checkText(old[i][5], next[i][5]);
  }
  return true;
}
export function validateDictionary(before: Uint8Array | null, after: Uint8Array): boolean {
  const old = before ? parseJson(before) : {},
    next = parseJson(after);
  if (
    ![old, next].every(
      (value) =>
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.values(value).every((item) => typeof item === "string")
    )
  )
    return false;
  if (Object.keys(old).some((key) => !Object.hasOwn(next, key))) return false;
  for (const [key, value] of Object.entries(next) as [string, string][])
    checkText(old[key] ?? key, value);
  return true;
}
export function validateCatalog(before: Uint8Array, after: Uint8Array): boolean {
  const old = parseJson(before),
    next = parseJson(after);
  if (
    !equal(Object.keys(old).sort(), Object.keys(next).sort()) ||
    old.entries.length !== next.entries.length
  )
    return false;
  for (let i = 0; i < old.entries.length; i++) {
    const previous = old.entries[i],
      current = next.entries[i];
    checkText(previous.hebrew, current.hebrew);
    for (const field of ["hebrew", "status", "translator_note"]) {
      if (field in current && typeof current[field] !== "string") return false;
      delete previous[field];
      delete current[field];
    }
  }
  return equal(old, next);
}
export function validateReferenceCatalog(
  before: Uint8Array | string,
  after: Uint8Array | string
): boolean {
  const old = parseJson(before),
    next = parseJson(after);
  if (!Array.isArray(old) || !Array.isArray(next) || old.length !== next.length) return false;
  for (let i = 0; i < old.length; i++) {
    const previous = old[i],
      current = next[i];
    if (
      !previous ||
      !current ||
      typeof previous !== "object" ||
      typeof current !== "object" ||
      typeof previous.he !== "string" ||
      typeof current.he !== "string"
    )
      return false;
    checkText(previous.he, current.he);
    const { he: _oldHe, ...oldRest } = previous;
    const { he: _newHe, ...newRest } = current;
    if (!equal(oldRest, newRest)) return false;
  }
  return true;
}
export function validateEditorialCsv(before: Uint8Array, after: Uint8Array): boolean {
  const old = csvRows(before, true),
    next = csvRows(after, true);
  if (
    !old.length ||
    !next.length ||
    !equal(old[0], EDITORIAL_HEADER) ||
    !equal(next[0], EDITORIAL_HEADER) ||
    old.length !== next.length
  )
    return false;
  for (let i = 1; i < old.length; i++) {
    if (
      old[i].length !== 8 ||
      next[i].length !== 8 ||
      !equal(old[i].slice(0, 6), next[i].slice(0, 6))
    )
      return false;
    for (const column of [6, 7]) checkText(old[i][column], next[i][column]);
    if (next[i][7].replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu, "") !== next[i][6]) return false;
  }
  return true;
}
export function validateGlossary(_before: Uint8Array | null, after: Uint8Array): boolean {
  const data = parseJson(after);
  return (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Object.entries(data).every(
      ([key, value]) => typeof value === "string" && !(key + value).includes("\0")
    )
  );
}
export function validateNotes(_before: Uint8Array | null, after: Uint8Array): boolean {
  return !decode(after).includes("\0");
}
type Validator = (before: Uint8Array | null, after: Uint8Array) => boolean;
export function validator(relative: string): Validator | null {
  if (relative === "catalog.csv") return validateEditorialCsv as Validator;
  if (["catalog.json", "catalog-niqqud.json"].includes(relative))
    return validateReferenceCatalog as Validator;
  if (relative === "niqqud-glossary.json") return validateGlossary;
  if (["character-glossary.md", "model-attribution.md"].includes(relative)) return validateNotes;
  if (relative === "payload/translation.csv") return validateCsv as Validator;
  if (relative === "translation-catalog.json") return validateCatalog as Validator;
  if (
    relative === "translations.json" ||
    /^(?:source\/)?translations\/(?:[\w.-]+\/)*[\w.-]+\.json$/u.test(relative)
  )
    return validateDictionary;
  return null;
}

type Git = (...args: string[]) => Buffer;
const git: Git = (...args) => execFileSync("git", args);
export function translationOnly(base: string, command: Git = git): boolean {
  const changes = decode(
    command("diff", "--name-status", "--no-renames", "-z", base, "HEAD")
  ).split("\0");
  const manifests = new Map<string, Set<string>>();
  const translations = new Map<
    string,
    { status: string; name: string; relative: string; validate: Validator }[]
  >();
  for (let i = 0; i + 1 < changes.length; i += 2) {
    const [status, name] = [changes[i], changes[i + 1]];
    const parts = name.split("/");
    if (
      parts.length < 4 ||
      parts[0] !== "patches-workspace" ||
      !/^he(?:-[\w-]+)?$/u.test(parts[2]) ||
      !["A", "M"].includes(status)
    )
      return false;
    if (!command("ls-tree", "HEAD", "--", name).toString().startsWith("100644 blob ")) return false;
    const directory = parts.slice(0, 3).join("/"),
      relative = parts.slice(3).join("/");
    if (status === "M" && /^patch(?:\.[\w-]+)*\.json$/u.test(relative)) {
      const set = manifests.get(directory) ?? new Set<string>();
      set.add(name);
      manifests.set(directory, set);
      continue;
    }
    const validate = validator(relative);
    if (!validate || (status === "A" && validate !== validateDictionary)) return false;
    const files = translations.get(directory) ?? [];
    files.push({ status, name, relative, validate });
    translations.set(directory, files);
  }
  if (!translations.size || [...manifests.keys()].some((directory) => !translations.has(directory)))
    return false;
  const fromBase = (path: string) => command("show", `${base}:${path}`);
  for (const [directory, files] of translations) {
    const payloads = new Map<string, [string, string]>();
    for (const { status, name, relative, validate } of files) {
      const before = status === "M" ? fromBase(name) : null;
      const after = readFileSync(name);
      if (!validate(before, after)) return false;
      if (relative.startsWith("payload/")) {
        if (!before) throw new Error(`Missing previous payload: ${name}`);
        payloads.set(relative, [sha(before), sha(after)]);
      }
    }
    if (
      (payloads.size || manifests.has(directory)) &&
      !validateManifests(directory, payloads, manifests.get(directory) ?? new Set(), fromBase)
    )
      return false;
  }
  return true;
}
function validateManifests(
  directory: string,
  payloads: Map<string, [string, string]>,
  changed: Set<string>,
  fromBase: (path: string) => Buffer
): boolean {
  const checked = new Set<string>();
  for (const file of readdirSync(directory)
    .filter((name) => /^patch.*\.json$/u.test(name))
    .sort()) {
    const name = join(directory, file).split("\\").join("/");
    const manifest = parseJson(readFileSync(name));
    const affected = (manifest.files ?? []).filter((entry: Json) =>
      payloads.has(entry.source?.path)
    );
    if (!affected.length && !changed.has(name)) continue;
    if (!affected.length || !changed.has(name))
      throw new Error(`Missing matching translation or checksum update in ${name}`);
    const previous = parseJson(fromBase(name));
    for (const entry of affected) {
      const source = entry.source,
        relative = source.path;
      const pair = payloads.get(relative);
      if (!pair) throw new Error(`Missing payload checksum: ${relative}`);
      const [oldDigest, digest] = pair;
      if (source.kind !== "copy") return false;
      if (source.sha256 !== digest)
        throw new Error(`Translation checksum does not match ${name}: ${relative}`);
      source.sha256 = oldDigest;
      if ("installed_sha256" in entry) {
        if (entry.installed_sha256 !== digest)
          throw new Error(`Installed translation checksum does not match ${name}: ${relative}`);
        entry.installed_sha256 = oldDigest;
      }
      checked.add(relative);
    }
    if (!equal(previous, manifest)) return false;
  }
  return checked.size === payloads.size && [...checked].every((item) => payloads.has(item));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(translationOnly(process.argv[2]) ? "true" : "false");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
