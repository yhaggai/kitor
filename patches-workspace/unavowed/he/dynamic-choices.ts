import assert from "node:assert/strict";
import { choiceWidth } from "./choices.ts";
import { clusters } from "./rtl.ts";

type Values = Record<string, string>;
const companions = ["Eli", "Mandana", "Vicki", "Logan", "Calli"];
const origins = [
  [4827251, 4827429, 4827492],
  [4827294, 4827447, 4827498],
  [4827381, 4827462, 4827507],
];

// Model the String.Replace inputs in game28.dta.4827119–4827668.
// Enumerate ordered pairs, including combinations a particular route may exclude.
export function checkDynamicChoices(
  options: { id: string; english: string }[],
  source: Map<string, string>,
  master: Map<string, string>,
  dictionary: Map<string, string>,
  plain: boolean,
  measure: (s: string) => number
) {
  const result = [];
  const logical = (key: string) => {
    const value = master.get(key);
    assert(value, key);
    return plain ? value.replace(/\p{M}/gu, "") : value;
  };
  const visual = (key: string) => {
    const value = dictionary.get(key);
    assert(value, key);
    return value;
  };
  const read = (offset: number) => {
    const key = source.get("game28.dta." + offset);
    assert(key, String(offset));
    return key;
  };
  for (const { id, english } of options) {
    if (!/\$(?!NEWHERONAME|HERONAME)[A-Z]/.test(english)) continue;
    const whole = english === "$HQMTGORIGIN";
    const template = whole ? english : logical(english);
    const compiled = whole ? english : visual(english);
    const tokens = english.match(/\$[A-Z0-9_]+/g)!;
    assert.deepEqual(template.match(/\$[A-Z0-9_]+/g)?.sort(), [...tokens].sort(), id);
    const seen = new Set<string>();
    let widest = 0;
    for (const first of companions)
      for (const second of companions) {
        if (first === second) continue;
        for (const female of [false, true])
          for (const [meeting, place, job] of origins) {
            const values: Values = {
              $FRIEND1: first,
              $FRIEND2: second,
              $HIMHER1: ["Eli", "Logan"].includes(first) ? "him" : "her",
              $HESHE: female ? "She" : "He",
              $HISHERME: female ? "her" : "his",
              $HIMHERME: female ? "her" : "him",
              $HQMTGORIGIN: read(meeting),
              $ORIGINPLACE: read(place),
              $AORIGIN: read(job),
            };
            const variant = tokens.map((t) => values[t] ?? t).join("|");
            if (seen.has(variant)) continue;
            seen.add(variant);
            const expand = (text: string, get: (key: string) => string) =>
              text.replace(/\$[A-Z0-9_]+/g, (t) => {
                if (t === "$HERONAME") return "W".repeat(12);
                if (t === "$NEWHERONAME") return "M".repeat(12);
                assert(values[t], id + " " + t);
                return get(values[t]);
              });
            const expected = expand(template, logical);
            const lines = expand(compiled, visual).split("[");
            const restored = lines.map((line) => clusters(line).reverse().join("")).join(" ");
            assert.equal(restored, expected, id + " " + variant);
            widest = Math.max(widest, ...lines.map(measure));
            assert(widest <= choiceWidth, id + " " + variant + " " + widest);
          }
      }
    result.push({ id, variants: seen.size, widest });
  }
  return result;
}
