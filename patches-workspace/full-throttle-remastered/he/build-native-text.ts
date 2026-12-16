import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parse } from "csv-parse/sync";
import { cinematicWidth, composeCinematicLines, composeGameplayLines } from "./cinematic-wrap.ts";
import { applyEdits, type NativeEdit, type NativeRecord, records } from "./native-info.ts";
import { encodeVisual, unpoint } from "./render-hebrew.ts";

type CatalogRow = Record<string, string>;
const control = /\{GP\.[A-Z0-9.]+\}|\[[A-Z][A-Z0-9_]*\]/g;
const logicalBreak = "\\n";
const root = fileURLToPath(new URL(".", import.meta.url));

function catalog(path: string): CatalogRow[] {
  return parse(readFileSync(path), {
    bom: true,
    columns: true,
    record_delimiter: ["\r\n", "\n", "\r"],
  }) as CatalogRow[];
}

function tokens(text: string): string {
  return (text.match(control) ?? []).sort().join("\0");
}

function collect(
  rows: CatalogRow[],
  stock: NativeRecord[],
  column: "replacement" | "hebrew_candidate",
  measure?: (bytes: Buffer) => number,
  measureGameplay?: (bytes: Buffer) => number,
  measureCommentary?: (bytes: Buffer) => number
) {
  const edits = new Map<number, NativeEdit>();
  for (const row of rows) {
    const i = Number(row.index);
    const original = stock[i];
    if (
      !original ||
      original.key.toString("latin1") !== row.id ||
      original.text.toString("latin1") !== row.english
    ) {
      throw new Error(`Catalog row ${row.index} belongs to a different source`);
    }
    if (edits.has(i)) throw new Error(`Duplicate catalog row ${i}`);
    let logical = unpoint(row[column]);
    if (column === "hebrew_candidate") logical = logical.replaceAll("^", "...");
    if (
      column === "replacement" &&
      logical.split(logicalBreak).length !== row.english.split(logicalBreak).length
    ) {
      throw new Error(`Literal line breaks changed at row ${i}`);
    }
    const prefix = original.text.subarray(0, 2).equals(Buffer.from("} ")) ? "} " : "";
    if (prefix && !logical.startsWith(prefix))
      throw new Error(`UI navigation marker changed at row ${i}`);
    const useCinematic =
      measure &&
      /^[^\\]+\\[^\\]+\.trs\\\d+$/i.test(row.id) &&
      !logical.includes(logicalBreak) &&
      !logical.startsWith("^");
    const isCommentary = i >= 3030 && column === "replacement";
    const lineMeasure = isCommentary
      ? measureCommentary
      : /-LINE\d+$/i.test(row.id)
        ? measureGameplay
        : undefined;
    const useExplicitBreaks =
      lineMeasure &&
      !logical.includes(logicalBreak) &&
      !logical.includes("\n") &&
      !logical.startsWith("^");
    const rendered = useCinematic
      ? composeCinematicLines(logical, measure, row.id).bytes.toString("latin1")
      : useExplicitBreaks
        ? composeGameplayLines(logical, lineMeasure, isCommentary ? 1100 : undefined).toString(
            "latin1"
          )
        : logical
            .slice(prefix.length)
            .split(logicalBreak)
            .map((part) => encodeVisual(part).toString("latin1"))
            .join(logicalBreak);
    if (column === "replacement" && tokens(rendered) !== tokens(row.english)) {
      throw new Error(`Controller tokens changed at row ${i}`);
    }
    edits.set(i, {
      key: original.key,
      original: original.text,
      replacement: Buffer.from(prefix + rendered, "latin1"),
    });
  }
  return edits;
}

function recovery(
  path: string,
  stock: NativeRecord[],
  measure?: (bytes: Buffer) => number,
  measureGameplay?: (bytes: Buffer) => number
) {
  return collect(
    catalog(path).filter((row) => row.status === "matched" && row.hebrew_candidate),
    stock,
    "hebrew_candidate",
    measure,
    measureGameplay
  );
}

function verify(source: Buffer, output: Buffer, speech: boolean, edits: Map<number, NativeEdit>) {
  const original = [...records(source, speech)];
  const rebuilt = [...records(output, speech)];
  const preserved = Buffer.from(output.subarray(0, source.length));
  if (original.length !== rebuilt.length)
    throw new Error("Compiled table has a different number of rows");
  for (const row of original) {
    const actual = rebuilt[row.index];
    const expected = edits.get(row.index)?.replacement ?? row.text;
    if (
      actual.pointer !== row.pointer ||
      !actual.key.equals(row.key) ||
      !actual.text.equals(expected)
    ) {
      throw new Error(`Compiled row ${row.index} failed to round-trip`);
    }
    if (edits.has(row.index)) source.copy(preserved, row.pointer, row.pointer, row.pointer + 4);
  }
  if (!preserved.equals(source))
    throw new Error("Compiled table modified bytes outside text pointers");
}

function writeGaps(output: string, stock: NativeRecord[], edits: Map<number, NativeEdit>) {
  const quote = (text: string) =>
    /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  const rows = stock
    .filter((row) => !edits.has(row.index))
    .map((row) =>
      [String(row.index), row.key.toString("latin1"), row.text.toString("latin1"), ""]
        .map(quote)
        .join(",")
    );
  writeFileSync(output, ["index,id,english,replacement", ...rows, ""].join("\r\n"), { flag: "wx" });
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    "ui-candidates": { type: "string" },
    "write-gaps": { type: "boolean" },
    "cinematic-font": { type: "string" },
    "gameplay-font": { type: "string" },
    "commentary-font": { type: "string" },
  },
});
if (positionals.length !== 4) {
  throw new Error(
    "Usage: bun build-native-text.ts STOCK_TABLES CANDIDATES CUTSCENE_SPEECH OUTPUT [--ui-candidates CSV] [--write-gaps] [--cinematic-font FONT] [--gameplay-font FONT] [--commentary-font FONT]"
  );
}
const [stock, candidates, cutscene, output] = positionals;
const measure = values["cinematic-font"]
  ? cinematicWidth(readFileSync(values["cinematic-font"]))
  : undefined;
const measureGameplay = values["gameplay-font"]
  ? cinematicWidth(readFileSync(values["gameplay-font"]))
  : undefined;
const measureCommentary = values["commentary-font"]
  ? cinematicWidth(readFileSync(values["commentary-font"]))
  : undefined;
const speechName = "en.speech.info";
const uiName = "en.uitext.info";
const originalSpeech = readFileSync(join(stock, speechName));
const originalUi = readFileSync(join(stock, uiName));
const speech = [...records(originalSpeech, true)];
const ui = [...records(originalUi, false)];
const classic = recovery(candidates, speech, measure, measureGameplay);
const scenes = [...records(readFileSync(cutscene), true)];
if (speech.length !== scenes.length)
  throw new Error("Cutscene table has a different number of speech records");
const sceneEdits = new Map<number, NativeEdit>();
for (const { index, key, text } of scenes) {
  const original = speech[index];
  if (!key.equals(original.key))
    throw new Error(`Cutscene table has a different ID at row ${index}`);
  if (!text.equals(original.text))
    sceneEdits.set(index, { key, original: original.text, replacement: text });
}
const authored = collect(
  catalog(join(root, "speech.he.csv")),
  speech,
  "replacement",
  measure,
  measureGameplay,
  measureCommentary
);
const corrections = collect(
  catalog(join(root, "speech-overrides.he.csv")),
  speech,
  "replacement",
  measure,
  measureGameplay
);
const labels = new Map(
  catalog(join(root, "object-labels.he.csv")).map((row) => [row.english, row.hebrew])
);
const uiEdits = new Map<number, NativeEdit>();
for (const { index, key, text } of ui) {
  const label = labels.get(text.toString("latin1"));
  if (key.equals(text) && label)
    uiEdits.set(index, { key, original: text, replacement: encodeVisual(label) });
}
const authoredUi = collect(catalog(join(root, "ui.he.csv")), ui, "replacement");
const classicUi = values["ui-candidates"]
  ? recovery(values["ui-candidates"], ui)
  : new Map<number, NativeEdit>();
for (const [i, edit] of [...classicUi, ...authoredUi]) uiEdits.set(i, edit);
const speechEdits = new Map([...authored, ...classic, ...sceneEdits, ...corrections]);
if (measureCommentary) {
  const overflows = [...speechEdits].filter(
    ([index, edit]) => index >= 3030 && edit.replacement.toString("latin1").split("\n").length > 2
  );
  if (overflows.length > 0) {
    console.warn(
      `Commentary exceeds the two-line Steam caption box at ${overflows.length} rows: ` +
        overflows
          .map(([index]) => index)
          .sort((a, b) => a - b)
          .join(", ")
    );
  }
}
const compiledSpeech = applyEdits(originalSpeech, true, speechEdits);
const compiledUi = applyEdits(originalUi, false, uiEdits);
verify(originalSpeech, compiledSpeech, true, speechEdits);
verify(originalUi, compiledUi, false, uiEdits);
const localization = join(output, "localization");
mkdirSync(output, { recursive: true });
mkdirSync(localization);
writeFileSync(join(localization, speechName), compiledSpeech);
writeFileSync(join(localization, uiName), compiledUi);
if (values["write-gaps"]) {
  writeGaps(join(output, "speech.gaps.csv"), speech, speechEdits);
  writeGaps(join(output, "ui.gaps.csv"), ui, uiEdits);
}
console.log(
  `Speech: ${speechEdits.size}/${speech.length} staged; UI: ${uiEdits.size}/${ui.length} staged`
);
