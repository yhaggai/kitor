import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { inflateRawSync } from "node:zlib";
import lzma from "lzma-purejs";
import { readEntry, withArchive } from "./archive.ts";
import { cinematicWidth, composeCinematicLines } from "./cinematic-wrap.ts";
import { applyEdits, type NativeEdit, records } from "./native-info.ts";
import { encodeVisual } from "./render-hebrew.ts";

const hebrew = /[\xe0-\xfa]/;
const fontPrefix = /^(?:\^f[0-9]{2})*/;
const subtitleFile = /^(?:DATA|VIDEO)\/[a-z0-9_.-]+\.trs$/i;
const cp1255 = new TextDecoder("windows-1255", { fatal: true });

function decompressZipLzma(data: Buffer, size: number): Buffer {
  if (data.length < 9 || data.readUInt16LE(2) !== 5 || data.readUInt32LE(5) > 64 * 1024 * 1024) {
    throw new Error("Invalid ZIP-LZMA properties");
  }
  const header = Buffer.alloc(13);
  data.copy(header, 0, 4, 9);
  header.writeBigUInt64LE(BigInt(size), 5);
  return Buffer.from(lzma.decompressFile(Buffer.concat([header, data.subarray(9)])));
}

function zipSubtitles(archive: Buffer): Map<string, string> {
  const end = archive.lastIndexOf(Buffer.from("504b0506", "hex"));
  if (
    end < 0 ||
    end + 22 > archive.length ||
    end + 22 + archive.readUInt16LE(end + 20) !== archive.length
  ) {
    throw new Error("Invalid classic patch ZIP directory");
  }
  const central = end - archive.readUInt32LE(end + 12);
  const prefix = central - archive.readUInt32LE(end + 16);
  const count = archive.readUInt16LE(end + 10);
  if (
    central < 0 ||
    prefix < 0 ||
    archive.readUInt32LE(end + 4) !== 0 ||
    count !== archive.readUInt16LE(end + 8)
  ) {
    throw new Error("Unsupported classic patch ZIP directory");
  }
  const files = new Map<string, string>();
  let cursor = central;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || archive.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error("Invalid classic patch ZIP entry");
    }
    const at = cursor;
    const nameLength = archive.readUInt16LE(at + 28);
    cursor += 46 + nameLength + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
    if (cursor > end) throw new Error("Truncated classic patch ZIP entry");
    const name = archive.toString("ascii", at + 46, at + 46 + nameLength);
    if (!subtitleFile.test(name)) continue;
    const local = prefix + archive.readUInt32LE(at + 42);
    if (local + 30 > central || archive.readUInt32LE(local) !== 0x04034b50) {
      throw new Error(`Invalid ZIP local header for ${name}`);
    }
    const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
    const finish = start + archive.readUInt32LE(at + 20);
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 24);
    if (
      ![0, 8, 14].includes(method) ||
      archive.readUInt16LE(at + 8) & 1 ||
      finish > central ||
      size > 1024 * 1024
    ) {
      throw new Error(`Unsupported ZIP subtitle member ${name}`);
    }
    const compressed = archive.subarray(start, finish);
    const data =
      method === 14
        ? decompressZipLzma(compressed, size)
        : method === 8
          ? inflateRawSync(compressed, { maxOutputLength: Math.max(1, size) })
          : compressed;
    if (data.length !== size || files.has(name))
      throw new Error(`Invalid ZIP subtitle member ${name}`);
    files.set(name, data.toString("latin1"));
  }
  return files;
}

function getSubtitles(source: string): Map<string, string> {
  if (!statSync(source).isDirectory()) return zipSubtitles(readFileSync(source));
  const filenames = readdirSync(source, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^(data|video)$/i.test(entry.name))
    .flatMap((entry) =>
      readdirSync(join(source, entry.name)).map((name) => `${entry.name}/${name}`)
    );
  const files = new Map(
    filenames
      .filter((name) => subtitleFile.test(name))
      .map((name) => [name, readFileSync(join(source, name)).toString("latin1")])
  );
  if (!files.size) throw new Error("No DATA or VIDEO subtitle files found in the classic patch");
  return files;
}

function encodeClassic(text: string, measure?: (bytes: Buffer) => number, cue?: string): string {
  const prefix = text.match(fontPrefix)![0];
  const logical = cp1255
    .decode(Buffer.from(text.slice(prefix.length), "latin1"))
    .replaceAll("\u00a0", " ");
  const bytes =
    measure && !prefix ? composeCinematicLines(logical, measure, cue).bytes : encodeVisual(logical);
  return prefix + bytes.toString("latin1");
}

function remap(english: string, classic: string, alreadyVisual: boolean) {
  const englishLines = english.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g) ?? [];
  const classicLines = classic.split(/\r\n|\r|\n/);
  const headers = (lines: string[]) =>
    lines
      .filter((line) => line.startsWith("#"))
      .map((line) => line.trim())
      .join("\n");
  if (headers(englishLines) !== headers(classicLines)) throw new Error("Subtitle headers differ");
  const sourceText = classicLines.filter((line) => line.startsWith("//"));
  let next = 0;
  let changed = 0;
  const output = englishLines.map((line) => {
    if (!line.startsWith("//")) return line;
    const text = sourceText[next++]?.slice(2);
    if (text === undefined) throw new Error("Subtitle line counts differ");
    const original = line.replace(/[\r\n]+$/, "");
    if (alreadyVisual ? text === original.slice(2) : !hebrew.test(text)) return line;
    changed++;
    return `//${alreadyVisual ? text : encodeClassic(text)}${line.slice(original.length)}`;
  });
  if (next !== sourceText.length) throw new Error("Subtitle line counts differ");
  return { data: output.join(""), changed };
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    "native-speech": { type: "boolean" },
    "visual-source": { type: "boolean" },
    "cinematic-font": { type: "string" },
  },
});
if (positionals.length !== 3) {
  throw new Error(
    "Usage: bun build-cutscenes.ts FULL.DATA CLASSIC_PATCH OUTPUT [--native-speech] [--visual-source] [--cinematic-font FONT]"
  );
}
const [archive, source, output] = positionals;
const measure = values["cinematic-font"] && cinematicWidth(readFileSync(values["cinematic-font"]));
const classic = getSubtitles(source);
const built = withArchive(archive, (fd, index) => {
  const rendered = new Map<string, string>();
  const byId = new Map<string, string>();
  let count = 0;
  for (const [path, content] of classic) {
    const entry = index.get(`en/${path.toLowerCase()}`);
    if (!entry) throw new Error(`No Remastered counterpart for ${path}`);
    const english = readEntry(fd, entry).toString("latin1");
    const result = remap(english, content, Boolean(values["visual-source"]));
    rendered.set(path, result.data);
    count += result.changed;
    const cue = /^#[^\r\n]*?[ \t](\d+)[ \t]*[\r\n]+\/\/([^\r\n]*)/gm;
    const originalCues = new Map([...english.matchAll(cue)].map((match) => [match[1], match[2]]));
    const prefix = path.toLowerCase().replaceAll("/", "\\") + "\\";
    for (const [, id, text] of content.matchAll(cue)) {
      if (values["visual-source"] ? originalCues.get(id) !== text : hebrew.test(text)) {
        byId.set(
          prefix + id,
          values["visual-source"] ? text : encodeClassic(text, measure || undefined, prefix + id)
        );
      }
    }
  }
  let native: Buffer | undefined;
  let edits = 0;
  if (values["native-speech"]) {
    const entry = index.get("localization/en.speech.info");
    if (!entry) throw new Error("Missing native speech table");
    const stock = readEntry(fd, entry);
    const changes = new Map<number, NativeEdit>();
    for (const row of records(stock, true)) {
      const translation = byId.get(row.key.toString("latin1").toLowerCase());
      if (translation !== undefined)
        changes.set(row.index, {
          key: row.key,
          original: row.text,
          replacement: Buffer.from(translation, "latin1"),
        });
    }
    native = applyEdits(stock, true, changes);
    edits = changes.size;
  }
  return { rendered, count, native, edits };
});

mkdirSync(output);
if (built.native) {
  mkdirSync(join(output, "localization"));
  writeFileSync(join(output, "localization", "en.speech.info"), built.native);
  console.log(`Replaced ${built.edits} native speech records for cutscenes`);
}
for (const [path, data] of built.rendered) {
  const destination = join(output, "EN", path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, data, "latin1");
}
console.log(
  `Built ${built.rendered.size} cutscene files with ${built.count} Hebrew subtitle lines`
);
