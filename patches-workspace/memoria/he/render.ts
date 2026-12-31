import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "csv-parse/sync";
import sharp from "sharp";
import { validateLine } from "./controls.ts";
import { deduplicate } from "./deduplicate.ts";
import { localized } from "./renderer/localized.ts";
import { buildRuntime, type Translation } from "./runtime-builder.ts";
import { verifyMovies } from "./verify-movies.ts";

const [source, inventory, catalog, output, resources, qa] = process.argv.slice(2);
assert(source && inventory && catalog && output && resources && (!qa || qa === "--qa"));
const rows: Translation[] = parse(readFileSync(catalog), { columns: true });
const records: {
  key: string;
  english: string;
  sound: string;
  name: string;
  field: string;
  parent: string;
}[] = JSON.parse(readFileSync(inventory, "utf8"));
const byKey = new Map(records.map((e) => [e.key, e]));
const dest = join(output, "memoria-he");
const media = process.env.MEMORIA_MOVIES;
assert(media, "Provide MEMORIA_MOVIES from media.ts");
const films = verifyMovies(
  media,
  Object.keys(JSON.parse(readFileSync(join(media, "report.json"), "utf8"))).sort()
);
mkdirSync(output);
mkdirSync(dest);
writeFileSync(join(dest, "hebrew-movies.json"), JSON.stringify(films));
execFileSync("clang", [
  "-Werror",
  "-arch",
  "x86_64",
  "-fobjc-arc",
  "-fblocks",
  "-bundle",
  "-framework",
  "Cocoa",
  "renderer/menu.m",
  "-o",
  join(dest, "rows.so"),
]);
const panels = new Set<string>();
const alternateKeys = new Set(["text/72209/539565", "text/74184/559799", "text/74185/559816"]);
const unvoiced = new Set([
  "60543",
  "66840",
  "72552",
  "72540",
  "57511",
  "72566",
  "35903",
  "35905",
  "35907",
  "35911",
  "39427",
  "39738",
  "39739",
  "56473",
  "70494",
  "70495",
  "70496",
]);
const objects = new Map<string, string>();
const map = new Map<string, string>();
const edits: Translation[] = [];
const buttons = new Set([
  "313",
  "314",
  "618",
  "619",
  "75653",
  "621",
  "622",
  "623",
  "12518",
  "12525",
  "12527",
  "849",
  "857",
  "858",
  "859",
]);
const slots = new Map<string, Translation>();
const reused: Record<string, string> = {};
const cache = new Map<string, string>();
const renamed = new Set<string>();
const eventsById = new Map<string, string>();
const ambiguous = new Set<string>();
const catalogByKey = new Map(rows.map((r) => [r.key, r]));
for (const item of records) {
  if (!item.sound) continue;
  const event = item.name.match(/^Id: (\d+)/)?.[1];
  if (!event) continue;
  const signature = JSON.stringify([item.english, catalogByKey.get(item.key)?.hebrew]);
  if (eventsById.has(event) && eventsById.get(event) !== signature) ambiguous.add(event);
  eventsById.set(event, signature);
}
const aliases = new Map<string, string>();
for (const row of rows.filter((r) => r.key.startsWith("text/"))) {
  const sourceRow = byKey.get(row.key);
  assert(sourceRow && sourceRow.english === row.english, row.key);
  const [, id, index] = row.key.split("/");
  assert(id && index && /^\d+$/.test(id) && /^\d+$/.test(index));
  const menu = buttons.has(id);
  const object =
    !sourceRow.sound &&
    ["251", "271"].includes(sourceRow.field) &&
    !sourceRow.name.includes("sys_loca:");
  if (object) {
    assert(/^[06]:\d+$/.test(sourceRow.parent) && !objects.has(sourceRow.parent), row.key);
    objects.set(sourceRow.parent, id);
  }
  if (alternateKeys.has(row.key)) {
    assert.equal(row.english, "Strafmaßnahme. Latrineschrubben.");
    continue;
  }
  const panel =
    !menu && !sourceRow.sound && !object && sourceRow.field === "180" && !unvoiced.has(id);
  if (panel) panels.add(id);
  if (!menu && !sourceRow.sound && !object && sourceRow.field !== "180") continue;
  const original = sourceRow.name.match(/^Id: (\d+)/)?.[1];
  const event = menu || !original || ambiguous.has(original) ? id : original;
  if (!menu && event !== original) renamed.add(id);
  if (!aliases.has(event)) aliases.set(event, index);
  const line = row.hebrew
    .replace(/^<vs=GameVersion> - /, "")
    .replace(/ \(<v=volume_\w+> %\)$/, "")
    .replace(/<pa>$/, "")
    .replaceAll("<br/>", "\n");
  assert(/[א-ת]/u.test(line) && !/[<>{}\r\\]/.test(line), row.key);
  validateLine(row.key, row.english, row.hebrew);
  assert(!map.has(id), row.key);
  map.set(id, index);
  edits.push(row);
  const other = slots.get(index);
  if (other) {
    assert.equal(other.english, row.english);
    assert.equal(other.hebrew, row.hebrew);
    continue;
  }
  slots.set(index, row);
  const color = id === "12518" || id === "849" ? "#e3cbb2" : "white";
  const signature = JSON.stringify([menu, panel, id === "56681", color, line]);
  const fileName = join(dest, index + ".png");
  const previous = cache.get(signature);
  if (previous) {
    reused[index] = previous;
    continue;
  }
  cache.set(signature, index);
  const escapedText = line.replaceAll("&", "&amp;");
  const { data, info } = await sharp({
    text: {
      text: '<span foreground="' + color + '">' + escapedText + "</span>",
      font: "Times New Roman " + (menu ? 38 : panel ? 30 : 34),
      fontfile: "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
      rgba: true,
      width: menu ? 420 : id === "56681" ? 1520 : panel ? 920 : 1280,
      align: "center",
      spacing: 9,
      wrap: "word",
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  assert(
    info.height <= (menu ? 64 : id === "56681" ? 12000 : panel ? 960 : 160) &&
      info.width <= (menu ? 420 : id === "56681" ? 1520 : 1280),
    row.key
  );
  const mask = await sharp(data)
    .extend({ top: 4, left: 4, right: 4, bottom: 4, background: "#00000000" })
    .linear([0, 0, 0, 1], [0, 0, 0, 0])
    .blur(1.4)
    .png()
    .toBuffer();
  await sharp(mask)
    .composite([{ input: data, top: 4, left: 4 }])
    .png()
    .toFile(fileName);
}
for (const id of buttons) assert(map.has(id), id);
assert.deepEqual(renamed, new Set(["75600", "75625", "75626", "75627", "75652"]));
assert.equal(objects.size, 1523);
assert.equal(map.size, 12808);
assert.equal(slots.size, 12803);
const dynamic = await localized(rows, byKey, dest);
writeFileSync(join(output, "localized.json"), JSON.stringify(dynamic.manifest, null, 2));
const choices: Record<string, { id: string; source: string }> = {};
const options = rows
  .filter((row) => row.key.startsWith("choice/"))
  .sort((a, b) => (a.key < b.key ? -1 : 1));
assert.equal(options.length, 487);
for (const [i, row] of options.entries()) {
  validateLine(row.key, row.english, row.hebrew);
  if (!row.english) {
    assert.equal(row.key, "choice/2/D212/MC6/01");
    continue;
  }
  const key = row.key.split("/").slice(2).join("/");
  assert(!choices[key] && /^D[0-9]+\/MC[0-9]+\/(?:[0-9]+|ende)$/.test(key), key);
  const id = String(8000000 + i);
  const line = row.hebrew.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const img = await sharp({
    text: {
      text: '<span foreground="white">' + line + "</span>",
      font: "Times New Roman 34",
      fontfile: "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
      rgba: true,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  assert(img.info.width <= 1350 && img.info.height <= 64, row.key);
  writeFileSync(join(dest, id + ".png"), img.data);
  choices[key] = { id, source: row.english };
}
assert.equal(Object.keys(choices).length, 486);
writeFileSync(join(output, "choices.json"), JSON.stringify(choices, null, 2));
for (const [id, label] of [
  ["9999901", "עִבְרִית"],
  ["9999902", "English"],
] as const) {
  await sharp({
    text: {
      text: '<span foreground="white">' + label + "</span>",
      font: "Times New Roman 38",
      fontfile: "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
      rgba: true,
    },
  })
    .png()
    .toFile(join(dest, id + ".png"));
}
deduplicate(dest, reused);
const file = join(output, "voices_EN.lua");
const quote = (s: string) => JSON.stringify(s);
const lookup = [...aliases].map(([id, index]) => "[" + quote(id) + "]=" + quote(index)).join(",");
const events = readFileSync("renderer/events.lua", "utf8");
const log = qa
  ? "local trace=assert(io.open(" +
    quote(resolve(output, "trace.tsv")) +
    ',"w"))\nfunction memoriaTrace(...) trace:write(table.concat({...},"\\t"),"\\n") trace:flush() end\ncheckUseLanguageSelect=function() lang_SelectCondition:setValue(T194,false) return false end'
  : "local function memoriaTrace() end";
const setup = `
${log}
${readFileSync("renderer/language.lua", "utf8")}
${readFileSync("renderer/choices.lua", "utf8")}
${readFileSync("renderer/localized.lua", "utf8")}
${events}
local panels={${[...panels].map((id) => "[" + quote(id) + "]=true").join(",")}}
local objects={${[...objects].map(([key, id]) => "[" + quote(key) + "]=" + quote(id)).join(",")}}
local dynamic={${dynamic.entries}}
local choices={${Object.entries(choices)
  .map(([key, c]) => "[" + quote(key) + "]={" + quote(c.id) + "," + quote(c.source) + "}")
  .join(",")}}
local assets="memoria-he/"
local modulePath="@executable_path/../Resources/memoria-he/rows.so"
local rows={${lookup}}
`;
buildRuntime(source, file, edits, setup);
writeFileSync(join(output, "panels.json"), JSON.stringify([...panels]));
writeFileSync(join(output, "objects.json"), JSON.stringify(Object.fromEntries(objects)));
writeFileSync(join(output, "events.json"), JSON.stringify(Object.fromEntries(aliases)));
writeFileSync(join(output, "rows.json"), JSON.stringify(Object.fromEntries(map), null, 2));
writeFileSync(join(output, "renamed.json"), JSON.stringify([...renamed].sort()));
console.log({ events: map.size, slots: slots.size, textures: cache.size, renamed });
