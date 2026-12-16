declare module "fontkit" {
  interface Glyph {
    advanceWidth: number;
    bbox: { minX: number; minY: number; maxX: number; maxY: number };
    path: { toSVG(): string };
  }

  interface Font {
    unitsPerEm: number;
    getVariation(settings: Record<string, number>): Font;
    glyphForCodePoint(codepoint: number): Glyph;
  }

  export function openSync(path: string): Font;
}
