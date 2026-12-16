import assert from "node:assert/strict";
import { clusters } from "./rtl.ts";

// The rooftop options start at x=20 in a 640px scene. Keep 30px spare
// inside that area. Names are entered at runtime, so budget for each one.
export const choiceWidth = 570;
export function optionWidth(line: string, measure: (s: string) => number) {
  return clusters(line).reduce(
    (sum, c) => sum + (/^\$(?:NEW)?HERONAME$/.test(c) ? Math.max(180, measure(c)) : measure(c)),
    0
  );
}

// Identify sentence boundaries, not byte offsets. Keep the label with the
// first sentence. The editor continues to hold one logical line per option.
const breaks = new Map([
  ["dialog.139.9", "אִתִּי?"],
  ["dialog.189.16", "$HERONAME."],
  ["dialog.222.2", "הָלְאָה?"],
  ["dialog.138.14", "הַמְּלֵאָה."],
  ["dialog.138.17", "אֲנִי."],
  ["dialog.142.22", "לֹא?"],
  ["dialog.159.28", "עֵסֶק."],
  ["dialog.188.17", "$HERONAME."],
  ["dialog.189.15", "$HERONAME..."],
]);
export function choiceLayout(id: string, text: string, measure: (s: string) => number) {
  if (!id.startsWith("dialog.")) return text;
  const boundary = breaks.get(id);
  if (boundary && optionWidth(text, measure) > choiceWidth) {
    assert(text.includes(boundary + " "), id + " needs a new sentence boundary");
    text = text.replace(boundary + " ", boundary + "[");
  }
  for (const line of text.split("[")) assert(optionWidth(line, measure) <= choiceWidth, id);
  return text;
}
