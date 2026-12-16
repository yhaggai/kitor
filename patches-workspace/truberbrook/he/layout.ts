import { visual } from "./extend.ts";
import { clusters, glyph, split } from "./glyph.ts";

const widths = new Map(clusters.map((c) => [c, glyph(c).advance / 126]));
function width(s: string) {
  return split(s).reduce((total, c) => total + (widths.get(c) ?? (c === " " ? 0.3 : 0.6)), 0);
}
// Break logical lines before bidi reordering. The dialogue box is 1400 units at 32 pt.
export function dialogue(s: string) {
  return visual(
    s
      .split("\n")
      .map((line) => {
        if (width(line) <= 41) return line;
        const lines: string[] = [];
        let current = "";
        for (const word of line.split(" ")) {
          const next = current ? current + " " + word : word;
          if (current && width(next) > 41) {
            lines.push(current);
            current = word;
          } else current = next;
        }
        return [...lines, current].join("\n");
      })
      .join("\n")
  );
}
