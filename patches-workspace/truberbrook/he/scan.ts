import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { translations } from "./catalog.ts";
import { dir, fields, objects } from "./unity.ts";

const entries = [],
  images = [];
for (const file of readdirSync(dir).filter((x) => /\.assets$|^level\d+$/.test(x))) {
  const list = objects(readFileSync(dir + file));
  for (const { id, type, data } of list) {
    if (type !== 114 || data.length < 32) continue;
    const script = Number(data.readBigInt64LE(20));
    if (![330, 491, 833].includes(script)) continue;
    const row = fields(data, 28, script === 330 ? 25 : 13);
    const key = file + ":" + id;
    if (script === 491) {
      images.push(key);
      continue;
    }
    if (!row.length) throw Error(key);
    entries.push({
      key,
      kind: script === 330 ? "dialogue" : "ui",
      name: row[0]!,
      text: row[2]!,
      preview: row[14] ?? "",
      de: row[1]!,
    });
  }
}
writeFileSync("runtime.json", JSON.stringify({ entries, images }, null, 2));
const ui = [...new Set(entries.filter((e) => e.kind === "ui").map((e) => e.text))].sort();
const d = entries.filter((e) => e.kind === "dialogue");
const directions = new Set(
  d
    .filter(
      (e) =>
        e.text === e.de &&
        !e.preview &&
        (e.text === "// NOT USED" || e.text === "// USE OTHER TAKE")
    )
    .map((e) => e.name)
);
if (directions.size !== 15) throw Error("Recheck standalone recording instructions");
console.log(
  d.length,
  new Set(d.map((e) => e.name)).size,
  d.filter((e) => e.preview).length,
  d.filter((e) => !e.text).length
);
const { he, choices, labels } = translations(entries, directions);
const translated = entries
  .filter((e) => e.kind === "ui")
  .map(({ key, text }) => {
    const he = labels[text];
    if (
      he === undefined ||
      he.replace(/[^0-9]/g, "") !== text.replace(/[^0-9]/g, "") ||
      (/[a-z]/.test(text) && !/[\u05b0-\u05bb]|וּ/.test(he))
    )
      throw Error(key + text);
    return { key, text, he };
  });
if (
  new Set(translated.map((e) => e.key)).size !== translated.length ||
  ui.length !== Object.keys(labels).length
)
  throw Error("UI key mismatch");
writeFileSync("ui-by-id.json", JSON.stringify(translated, null, 2));
console.log(
  translated.length,
  "UI instances",
  ui.length,
  "values",
  images.length,
  "image references"
);
const telegram = d.filter((e) => /^e_04_wett_18_(MET|TAN)zahl/.test(e.name));
if (telegram.length !== 39 || telegram.filter((e) => e.preview).length !== 30)
  throw Error("Unexpected telegram inventory");
for (const { name, text, preview, de } of telegram) {
  const digits = name.split("zahl")[1]!.replace(/z$/, "");
  if (
    !/^(?:\d{5}|333)$/.test(digits) ||
    text !== digits.split("").join(" ") ||
    text !== de ||
    preview !== (name.includes("TANzahl") ? text : "")
  )
    throw Error("Telegram mismatch " + name);
  he[name] = text;
}
for (const [id, line] of Object.entries(he)) {
  if (telegram.some((e) => e.name === id && e.text === line)) continue;
  if (directions.has(id)) throw Error("Recording instruction translated " + id);
  if (line === "..." && d.some((e) => e.name === id && e.text === line)) continue;
  if (line === "C3H8 ..." && d.some((e) => e.name === id && e.text === line)) continue;
  if (!d.some((e) => e.name === id && e.text) || !/[\u05b0-\u05bb]|וּ/.test(line)) throw Error(id);
}
console.log(Object.keys(he).length, "dialogue drafts");
for (const e of telegram) if (e.preview) choices[e.name] = e.preview;
for (const [id, line] of Object.entries(choices)) {
  if (telegram.some((e) => e.name === id && e.preview === line)) continue;
  if (line === "0" && d.some((e) => e.name === id && e.preview === "0")) continue;
  if (!d.some((e) => e.name === id && e.preview) || !/[\u05b0-\u05bb]|וּ/.test(line))
    throw Error(id);
}
const pending = d.filter(
  (e) => !directions.has(e.name) && ((e.text && !he[e.name]) || (e.preview && !choices[e.name]))
);
console.log(
  Object.keys(choices).length,
  "choice drafts",
  pending.length,
  "entries with outstanding text or choice"
);
writeFileSync(
  "dialogue-by-id.json",
  JSON.stringify(
    d.map(({ key, name, text, preview }) => ({
      key,
      name,
      text,
      preview,
      he: directions.has(name) ? "" : (he[name] ?? null),
      choice: choices[name] ?? null,
      recordingOnly: directions.has(name),
    })),
    null,
    2
  )
);
JSON.parse(readFileSync("names.json", "utf8"));
for (const e of d) {
  if (directions.has(e.name)) continue;
  for (const [original, draft] of [
    [e.text, he[e.name]],
    [e.preview, choices[e.name]],
  ] as const) {
    if (!original && !draft) continue;
    const tokens = (s: string) =>
      JSON.stringify(
        s.match(
          /\[|\]|μ|ODN|CIA|BND|HVA|FBI|NSA|%|B23|C3H8|RAM|Acer pseudoplatanus|Sherman\+\+|Sven_Q45|SpVgg|\d+|<[^>]*>|\{[^}]*\}|\n/g
        ) ?? []
      );
    if (!draft || tokens(original) !== tokens(draft))
      throw Error(e.name + " protected token or coverage error");
  }
}
console.log(
  "All scenes verified",
  d.length,
  "entries",
  d.filter((e) => e.preview).length,
  "choices"
);
const group = (id: string) => (id.startsWith("e_") ? id.split("_")[1] : "misc");
const chapters = [...new Set(d.map((e) => group(e.name)))];
const coverage = chapters.map((chapter) => {
  const rows = d.filter((e) => group(e.name) === chapter);
  return {
    chapter,
    objects: rows.length,
    sourceText: rows.filter((e) => e.text).length,
    recordingOnly: rows.filter((e) => directions.has(e.name)).length,
    translated: rows.filter((e) => he[e.name]).length,
    choices: rows.filter((e) => e.preview).length,
    translatedChoices: rows.filter((e) => choices[e.name]).length,
  };
});
console.table(coverage);
writeFileSync("coverage.json", JSON.stringify(coverage, null, 2) + "\n");
for (const [file, data] of Object.entries({ he, choices, ui: labels }))
  writeFileSync(file + ".json", JSON.stringify(data, null, 2) + "\n");
