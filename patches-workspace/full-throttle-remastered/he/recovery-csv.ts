import { writeFileSync } from "node:fs";

export function uniqueAppend<K, V>(index: Map<K, Set<V>>, key: K, value: V): void {
  const values = index.get(key);
  if (values) values.add(value);
  else index.set(key, new Set([value]));
}

export function asciiLower(text: string): string {
  return text.replace(/[A-Z]/g, (char) => char.toLowerCase());
}

export function decodeClassicHebrew(text: string, fatal = true): string {
  // These are undefined in CP1255. Some decoders map them to legacy controls.
  const undefinedBytes = /[\x81\x8a\x8c-\x90\x9a\x9c-\x9f\xca\xd9-\xdf\xfb\xfc\xff]/g;
  if (fatal && text.search(undefinedBytes) !== -1) throw new Error("Undefined classic Hebrew byte");
  return new TextDecoder("windows-1255", { fatal }).decode(Buffer.from(text, "latin1"));
}

export type CandidateRow = [number, string, string, string, "matched" | "ambiguous" | "unmapped"];

export function writeCandidates(path: string, rows: Iterable<CandidateRow>): void {
  const quote = (text: string) =>
    /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  const counts: Record<string, number> = {};
  const lines = ["index,id,english,hebrew_candidate,status"];
  for (const [index, id, English, candidate, status] of rows) {
    lines.push([String(index), id, English, candidate, status].map(quote).join(","));
    counts[status] = (counts[status] ?? 0) + 1;
  }
  writeFileSync(path, [...lines, ""].join("\r\n"), { flag: "wx" });
  console.log(counts);
}
