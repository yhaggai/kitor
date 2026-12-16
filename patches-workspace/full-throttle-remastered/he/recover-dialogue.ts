import { readFileSync } from "node:fs";
import { records } from "./native-info.ts";
import { asciiLower, decodeClassicHebrew, uniqueAppend, writeCandidates } from "./recovery-csv.ts";

const [englishPath, hebrewPath, speechPath, output] = process.argv.slice(2);
if (!output)
  throw new Error(
    "Usage: bun recover-dialogue.ts ENGLISH_CLASSIC HEBREW_CLASSIC NATIVE_SPEECH OUTPUT"
  );

function classicStrings(path: string): Map<string, Set<string>> {
  const data = readFileSync(path);
  const result = new Map<string, Set<string>>();
  const marker = Buffer.from([0xff, 0x0a]);
  let offset = 0;
  for (
    offset = data.indexOf(marker, offset);
    offset !== -1;
    offset = data.indexOf(marker, offset)
  ) {
    const start = offset;
    offset += 1;
    if (
      start + 17 >= data.length ||
      ![4, 8, 12].every((add) => data[start + add] === 0xff && data[start + add + 1] === 0x0a)
    )
      continue;
    let end = start + 16;
    while (end <= start + 915 && data[end] >= 0x20 && data[end] !== 0xff) end++;
    if (data[end] !== 0 || end === start + 16) continue;
    uniqueAppend(
      result,
      data.toString("latin1", start, start + 16),
      data.toString("latin1", start + 16, end)
    );
    offset = end + 1;
  }
  return result;
}

const normalize = (text: string) => asciiLower(text).replace(/[^a-z0-9]/g, "");
const english = classicStrings(englishPath);
const hebrew = classicStrings(hebrewPath);
const choices = new Map<string, Set<string>>();
for (const [control, originals] of english) {
  const translations = hebrew.get(control);
  if (originals.size !== 1 || translations?.size !== 1) continue;
  const key = normalize([...originals][0]);
  const translation = [...translations][0];
  if (key && /[\xe0-\xfa]/.test(translation)) uniqueAppend(choices, key, translation);
}

writeCandidates(
  output,
  [...records(readFileSync(speechPath), true)].map(({ index, key, text }) => {
    const source = text.toString("latin1");
    const alternatives = choices.get(normalize(source));
    const status =
      alternatives?.size === 1 ? "matched" : alternatives?.size ? "ambiguous" : "unmapped";
    const candidate =
      status === "matched" && alternatives ? decodeClassicHebrew([...alternatives][0], false) : "";
    return [index, key.toString("latin1"), source, candidate, status];
  })
);
