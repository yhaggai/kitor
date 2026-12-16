// Keep grouped numbers, voice-independent placeholders and pointed letters intact.
export const clusters = (s: string): string[] =>
  s.match(
    /[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*|\$[A-Za-z_][A-Za-z_0-9]*|%[.\d]*[disf]|\$?\d+(?:,\d{3})+(?:\.\d+)?|\$\d+(?:\.\d+)?|(?:[A-Z]\.){2,}\.*(?![A-Za-z0-9.])|:p(?![A-Za-z0-9])|[A-Za-z0-9]+(?:[./:&_-][A-Za-z0-9]+)*|./gu
  ) ?? [];

// AGS appends a separately translated fragment after each of these journal
// passages. Two independently reversed strings cannot share a visual line.
const journalJoins = new Set(["game28.dta.643364", "game28.dta.643468", "game28.dta.666592"]);

export function journalLayout(id: string, text: string, native: boolean): string {
  if (native || !journalJoins.has(id)) return text;
  if (!text.endsWith(" ")) throw new Error("Missing journal separator at " + id);
  return text.slice(0, -1) + "[";
}

// Jess's side of the argument uses a fixed right margin on every line.
export function visualClusters(line: string): string[] {
  const padding = line.match(/ {20}$/)?.[0] ?? "";
  const text = line.slice(0, line.length - padding.length);
  return [...clusters(text).reverse(), ...padding];
}
