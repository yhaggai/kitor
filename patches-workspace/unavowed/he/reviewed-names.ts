import assert from "node:assert/strict";
import fs from "node:fs";
import { lookupKey } from "./labels.ts";
import { clusters } from "./rtl.ts";

// English "art" can refer to the character, an art form or a license plate.
// The three title-case exceptions refer to artwork and commentary.
const artwork = new Set(["game28.dta.3843348", "game28.dta.3845939", "game28.dta.4273925"]);
// The crafting item and the drink-of-the-month notice are common nouns.
const material = new Set(["room54.crm.274528", "room54.crm.274559"]);
// The siblings' initials, Winnie's nickname and Logan's friend also
// match contractions, signatures, lottery verbs and inventory objects.
const contextual: Record<string, string[]> = {
  D: ["room47.crm.867119"],
  V: ["room48.crm.488469"],
  Win: ["game28.dta.3910237", "room72.crm.603607", "game28.dta.4688598"],
  Crystal: ["game28.dta.3768715"],
};
// Preserve the stop in borrowed names even after a Hebrew preposition.
const fixedInitial = new Set([
  "Brooklyn",
  "Bellevue",
  "Beckett",
  "Billop",
  "Prospect Park",
  "Broadway",
  "Boston",
  "Paris",
  "Brighton beach",
  "Beijing",
  "Jersey",
  "Gloria",
  "Julie",
  "Dave",
  "Tompkins Square Park",
  "Barbados",
]);
const withoutMarks = (s: string) => s.replace(/\p{M}/gu, "");
function forms(name: string, canonical: string) {
  if (name === "Manhattan Detention Complex") return [canonical, "בֵּית הַמַּעֲצָר הַיָּשָׁן וְהַטּוֹב שֶׁל מַנְהָטֶן"];
  if (name === "Unavowed") return [canonical, "לַנִּסְתָּרִים"];
  if (name === "General Zarug" || name === "The Bronx" || name === "North Woods")
    return [canonical, canonical.slice(2)];
  if (name === "Hibiscus Rue") return [canonical, canonical.replace(" ", " הַ")];
  return [canonical];
}
export function checkReviewedNames(
  master: Record<string, [string, string]>,
  pointed: Map<string, string>,
  plain: Map<string, string>
) {
  const names = JSON.parse(fs.readFileSync("names.json", "utf8"));
  const rows = Object.entries(master);
  const report = [];
  const pending = [];
  const written = [];
  for (const [name, entry] of Object.entries(names) as [string, Record<string, unknown>][]) {
    const pattern = new RegExp(
      "(?<![a-z])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z])",
      "i"
    );
    if (entry.status !== "audio reviewed") {
      const matchingSpeechIds: string[] = [],
        matchingTextIds: string[] = [];
      for (const [id, [english]] of rows) {
        if (!pattern.test(english)) continue;
        (/^&[0-9]+ /.test(english) ? matchingSpeechIds : matchingTextIds).push(id);
      }
      pending.push({
        name,
        status: entry.status,
        source: entry.source,
        matchingSpeechIds,
        matchingTextIds,
      });
      if (matchingSpeechIds.length) {
        assert.equal(name, "Keara", "Unreviewed spoken name " + name);
        assert.deepEqual(matchingSpeechIds.sort(), ["game28.dta.646459", "room60.crm.731291"]);
      }
    }
    const audio = entry.audio;
    if (entry.status === "audio reviewed") assert(Array.isArray(audio) && audio.length > 0, name);
    const canonical = Object.entries(entry)
      .filter(([k]) => /[א-ת]/.test(k))
      .map(([, v]) => String(v));
    assert(canonical.length, name);
    const ids = [];
    for (const [id, [english, hebrew]] of rows) {
      if (!pattern.test(english) && !(name === "Eternox" && id === "game28.dta.4827429")) continue;
      if (contextual[name] && !contextual[name].includes(id)) continue;
      if ((name === "Sun" || name === "Joy") && !english.includes(name)) continue;
      if (name === "Art" && (!english.includes("Art") || artwork.has(id))) continue;
      if (name === "Clay" && material.has(id)) continue;
      if (name === "June" && id === "room50.crm.401312") continue;
      const variants = canonical.flatMap((s) => forms(name, s));
      // Attached prefixes can add or remove a dagesh on the first letter.
      // Require every other mark, including the vowel of that first letter.
      const form = variants
        .flatMap((s) =>
          fixedInitial.has(name)
            ? [s]
            : [s, s[1] === "ּ" ? s[0] + s.slice(2) : s[0] + "ּ" + s.slice(1)]
        )
        .find((s) => hebrew.includes(s));
      assert(form, name + " " + id);
      // The second speech cue calls out the name twice.
      const count = name === "Keara" && id === "room60.crm.731291" ? 2 : 1;
      const key = lookupKey(id, english);
      for (const dict of [pointed, plain]) {
        const visual = dict.get(key);
        assert(visual, id);
        const restored = visual
          .replace(/^&\d+ /, "")
          .split("[")
          .map((line) => clusters(line).reverse().join(""))
          .join(" ");
        assert(
          restored.split(dict === pointed ? form : withoutMarks(form)).length > count,
          name + " " + id
        );
        if (/^&\d+ /.test(english) && form.includes(" ")) {
          assert(
            visual
              .split("[")
              .some((line) =>
                withoutMarks(clusters(line).reverse().join("")).includes(withoutMarks(form))
              ),
            "Broken name " + name + " " + id
          );
        }
      }
      ids.push(id);
    }
    assert(ids.length, name);
    if (contextual[name]) assert.deepEqual(ids.sort(), [...contextual[name]].sort(), name);
    if (entry.status === "audio reviewed") report.push({ name, audio, ids });
    else if (name !== "Keara") written.push({ name, ids });
  }
  fs.writeFileSync("evidence/reviewed-names.json", JSON.stringify(report, null, 2) + "\n");
  fs.writeFileSync("evidence/pending-names.json", JSON.stringify(pending, null, 2) + "\n");
  fs.writeFileSync("evidence/written-names.json", JSON.stringify(written, null, 2) + "\n");
  console.log({ writtenNames: written.length });
  return report.length;
}
