import { readFileSync, writeFileSync } from "node:fs";

const source: { entries: { name: string; text: string; preview: string }[] } = JSON.parse(
  readFileSync("runtime.json", "utf8")
);
const master: Record<string, string> = JSON.parse(readFileSync("he.json", "utf8"));
const choices: Record<string, string> = JSON.parse(readFileSync("choices.json", "utf8"));
const prefix = process.argv[2];
if (prefix === undefined) throw Error("Specify ID prefix");
for (const row of readFileSync(0, "utf8").trimEnd().split("\n")) {
  const [suffix, line, choice, ...extra] = row.split("|");
  const id = prefix + suffix;
  const entry = source.entries.find((e) => e.name === id);
  if (
    !entry ||
    line === undefined ||
    !!line !== !!entry.text ||
    (!line && !choice) ||
    master[id] ||
    choices[id] ||
    extra.length ||
    !!entry.preview !== !!choice
  )
    throw Error(id);
  if (line) master[id] = line;
  if (choice) {
    if (choice === "=" && entry.preview !== entry.text) throw Error("Preview mismatch " + id);
    choices[id] = choice === "=" ? line : choice;
  }
}
for (const [file, data] of [
  ["he.json", master],
  ["choices.json", choices],
] as const)
  writeFileSync(
    file,
    JSON.stringify(
      Object.fromEntries(Object.entries(data).sort(([a], [b]) => a.localeCompare(b, "en"))),
      null,
      2
    ) + "\n"
  );
