import { readFileSync, writeFileSync } from "node:fs";

const path = "kitor/contribution-catalogs.json";
const orig = readFileSync(path, "utf8");
const entry = {
  id: "deponia",
  game: "deponia",
  title: "Deponia",
  label: "Hebrew with niqqud",
  path: "patches-workspace/deponia/he/translation-catalog.csv",
  header: ["key", "english", "hebrew"],
  key: 0,
  speaker: null,
  context: [],
  english: 1,
  editable: [2],
  skip: 1,
  locked_keys: "71190 71193 71196 71199 71202 71206 71211 71218 71223 71229".split(" "),
  tokens: String.raw`<[^>]+>|\{[^}]+\}|\\[rnt]|\d+|%[sd]|\*`,
};
if (!orig.includes('"deponia"'))
  writeFileSync(
    path,
    orig.replace(/^\[/, "[\n  " + JSON.stringify(entry, null, 2).replaceAll("\n", "\n  ") + ",")
  );
