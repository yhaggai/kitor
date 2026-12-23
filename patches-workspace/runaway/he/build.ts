import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "csv-parse/sync";

type Row = { id: string; source: string; translation: string };
const load = (file: string): Row[] => parse(readFileSync(file), { columns: true });
const source = new Map(load("dialogue.source.csv").map((row) => [row.id, row.source]));
for (const match of readFileSync("source.en.po", "utf8").matchAll(
  /^msgctxt (".*")\nmsgid (".*")$/gm
))
  source.set(JSON.parse(match[1]), JSON.parse(match[2]));
// Transcribed from the six RGB565 title layers in RESOURCE.A00.
const titles = [
  "WAKE ME BEFORE DYING",
  "THE MYSTERIOUS CRUCIFIX",
  "THE GREAT ESCAPE",
  "CLOSE ENCOUNTERS OF THE FOURTH KIND",
  "GIFTS FROM THE CRYPT",
  "THE INDIAN, THE NUN AND THE FINGER",
];
for (const [i, title] of titles.entries()) source.set(`chapter.${i + 1}`, title);
// The Steam overlay adds two options absent from the upstream English PO.
source.set("menu.textLanguage", "Text language");
source.set("menu.hebrew", "Hebrew");
const chapters = load("chapters.csv");
for (const row of chapters) {
  const lines = row.translation.split("\n");
  if (!/^chapter\.[1-6]$/.test(row.id) || lines.length > 2 || lines.some((line) => !line.trim()))
    throw Error(row.id);
  if (row.translation) row.translation = row.id.slice(-1) + ". " + row.translation;
}
const rows = [...load("catalog.csv"), ...load("dialogue.csv"), ...chapters];
const records: Buffer[] = [];
for (const { id, source: original, translation } of rows) {
  if (source.get(id) !== original) throw Error("Unexpected ID or source " + id);
  source.delete(id);
  if (!translation.trim() || /[\0\r\t]/.test(translation))
    throw Error("Empty text or control character " + id);
  // Dialogue uses percent signs as apostrophes. Only UI text uses printf.
  const dialogue = /^(stage\d+|static0)-/.test(id);
  const markers = (text: string) =>
    (text.match(dialogue ? /[@#]/g : /%[duis]|[%@#]/g) ?? []).join("|");
  if (markers(original) !== markers(translation)) throw Error("Changed placeholders " + id);
  if (/[א-ת]/.test(translation) && !/[\u05b0-\u05bc\u05c7]/.test(translation))
    throw Error("Missing niqqud " + id);
  const key = Buffer.from(id);
  const text = Buffer.from(translation);
  const sizes = Buffer.alloc(4);
  sizes.writeUInt16LE(key.length);
  sizes.writeUInt16LE(text.length, 2);
  records.push(Buffer.concat([sizes, key, text]));
}
if (source.size) throw Error("Missing source rows");
const header = Buffer.from("5257545802000000", "hex");
header.writeUInt16LE(records.length, 6);
const payload = Buffer.concat([header, ...records]);
const original = resolve(process.argv[2]);
const out = resolve(process.argv[3]);
mkdirSync(out, { recursive: true });
const target = join(out, "hollywood.dat");
if (target === original) throw Error("Output must be isolated");
const tmp = mkdtempSync(join(out, ".build-"));
try {
  const archive = join(tmp, "hollywood.dat");
  copyFileSync(original, archive);
  mkdirSync(join(tmp, "runaway"));
  const file = join(tmp, "runaway/he.dat");
  writeFileSync(file, payload);
  const { utimesSync } = await import("node:fs");
  utimesSync(file, 946684800, 946684800);
  execFileSync("zip", ["-Xq", archive, "runaway/he.dat"], {
    cwd: tmp,
    env: { ...process.env, TZ: "UTC" },
  });
  const read = (path: string, entry: string) =>
    execFileSync("unzip", ["-p", path, entry], { maxBuffer: 16000000 });
  if (
    !read(archive, "runaway/he.dat").equals(payload) ||
    !read(archive, "runaway/en.dat").equals(read(original, "runaway/en.dat"))
  )
    throw Error("Archive mismatch");
  renameSync(archive, target);
  console.log(records.length, createHash("sha256").update(readFileSync(target)).digest("hex"));
} finally {
  rmSync(tmp, { recursive: true });
}
