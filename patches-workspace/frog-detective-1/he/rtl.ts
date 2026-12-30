import assert from "node:assert/strict";
import bidiFactory from "bidi-js";

const bidi = bidiFactory();
export const rtlCodes = new Map<string, string>();
const widths = new Map<string, number>();
export const origin = "\uf100";
type Metrics = {
  m_Width: number;
  m_Height: number;
  m_HorizontalBearingX: number;
  m_HorizontalBearingY: number;
  m_HorizontalAdvance: number;
};
type Glyph = { m_Index: number; m_Metrics: Metrics; m_Scale: number };
type Char = { m_Unicode: number; m_GlyphIndex: number; m_Scale: number };
let place: (glyph: string, shift: number) => string;
export function dialogueGlyphs(data: unknown, alphabet: Set<string>) {
  const t = data as {
    m_GlyphTable: Glyph[];
    m_CharacterTable: Char[];
    m_FaceInfo: { m_PointSize: number; m_Scale: number };
  };
  const unit = (30 * t.m_FaceInfo.m_Scale) / t.m_FaceInfo.m_PointSize;
  const glyphs = new Map(t.m_GlyphTable.map((g) => [g.m_Index, g]));
  const letters = new Map(t.m_CharacterTable.map((c) => [String.fromCharCode(c.m_Unicode), c]));
  const offsets = new Map<string, string>();
  rtlCodes.clear();
  widths.clear();
  let id = 55000;
  for (const s of [origin, ...alphabet]) {
    const c = letters.get(s === origin ? " " : s);
    assert(c, "missing glyph " + s + " " + s.charCodeAt(0));
    const g = glyphs.get(c.m_GlyphIndex)!;
    const m = g.m_Metrics;
    const code = s === origin ? s : String.fromCharCode(0xf101 + rtlCodes.size);
    const scale = unit * g.m_Scale * c.m_Scale;
    const width = m.m_HorizontalAdvance * scale + 2.3;
    const advance = (s === origin ? 1160 : -width) / scale - 1.5 / scale;
    if (s !== origin) {
      widths.set(s, width);
      rtlCodes.set(s, code);
    }
    t.m_GlyphTable.push({
      ...g,
      m_Index: id,
      m_Metrics: {
        ...m,
        m_HorizontalAdvance: advance,
        m_HorizontalBearingX: m.m_HorizontalBearingX - m.m_HorizontalAdvance,
      },
    });
    t.m_CharacterTable.push({ ...c, m_Unicode: code.charCodeAt(0), m_GlyphIndex: id++ });
  }
  // Keep the pen moving left while drawing each embedded run from its left edge.
  place = (glyph, shift) => {
    const key = glyph + ":" + shift;
    if (offsets.has(key)) return offsets.get(key)!;
    const code = String.fromCharCode(0xf500 + offsets.size);
    assert(code.charCodeAt(0) < 0xf900);
    const c = letters.get(glyph)!;
    const g = glyphs.get(c.m_GlyphIndex)!;
    const m = g.m_Metrics;
    const scale = unit * g.m_Scale * c.m_Scale;
    const metrics = {
      ...m,
      m_HorizontalAdvance: (-widths.get(glyph)! - 1.5) / scale,
      m_HorizontalBearingX: m.m_HorizontalBearingX - m.m_HorizontalAdvance + shift / scale,
    };
    t.m_GlyphTable.push({ ...g, m_Index: id, m_Metrics: metrics });
    t.m_CharacterTable.push({ ...c, m_Unicode: code.charCodeAt(0), m_GlyphIndex: id++ });
    offsets.set(key, code);
    return code;
  };
}
type Cell = { base: string; glyph: string; highlight: boolean };
export function layout(key: string, value: string, encode: (s: string) => string) {
  if (key === "_menu/ep2_sub_title") value = value.replace(" ", "\n").replace(" הַבִּלְתִּי", "\nהַבִּלְתִּי");
  if (key === "_credits/ep3/land_acknowledge")
    value = value
      .replace(" עַמֵּי ", "\nעַמֵּי ")
      .replace(". אָנוּ ", ".\nאָנוּ ")
      .replace(" בֶּעָבָר ", "\nבֶּעָבָר ");
  if (key === "_menu/options/language_name") return encode(value);
  const prefix = key.startsWith("_yarn/") ? (value.match(/^\w+: /)?.[0] ?? "") : "";
  const suffix = value.endsWith(" <dont_track>") ? " <dont_track>" : "";
  const body = value.slice(prefix.length, value.length - suffix.length);
  function part(s: string) {
    if (!/[א-ת]/.test(s)) return s;
    let hi = false;
    const cells: Cell[] = [];
    for (const piece of s.match(/<[^>]+>|[א-ת]\p{M}*|./gu) ?? []) {
      if (piece === "<highlight>" || piece === "</highlight>") {
        hi = piece === "<highlight>";
        continue;
      }
      cells.push({
        base: piece.startsWith("<") ? "\ufffc" : piece[0],
        glyph: encode(piece),
        highlight: hi,
      });
    }
    const lines: Cell[][] = [];
    let line: Cell[] = [],
      width = 0;
    for (const cell of cells) {
      const w = widths.get(cell.glyph) ?? 0;
      if (prefix && width + w > 1100) {
        const at = line.findLastIndex((c) => c.glyph === " ");
        assert(at > 0, key);
        lines.push(line.slice(0, at));
        line = line.slice(at + 1);
        width = line.reduce((sum, c) => sum + widths.get(c.glyph)!, 0);
      }
      line.push(cell);
      width += w;
    }
    lines.push(line);
    return lines
      .map((row) => {
        const text = row.map((c) => c.base).join("");
        const levels = bidi.getEmbeddingLevels(text, "rtl");
        const mirror = bidi.getMirroredCharactersMap(text, levels);
        const order = bidi.getReorderedIndices(text, levels);
        const embedded = new Map<number, string>();
        if (prefix) {
          order.reverse();
          for (let start = 0; start < order.length; ) {
            let end = start + 1;
            while (end < order.length && order[end] === order[end - 1] - 1) end++;
            if (end - start > 1) {
              const run = order.slice(start, end).reverse();
              const total = run.reduce((n, i) => n + widths.get(row[i].glyph)!, 0);
              let before = 0;
              for (const i of run) {
                const g = mirror.get(i) ?? row[i].glyph;
                const w = widths.get(g)!;
                embedded.set(i, place(g, 2 * before + w - total));
                before += w;
              }
              order.splice(start, run.length, ...run);
            }
            start = end;
          }
        }
        let marked = false,
          out = prefix ? origin : "";
        for (const i of order) {
          const c = row[i];
          if (c.highlight !== marked) {
            marked = c.highlight;
            out += marked ? "<highlight>" : "</highlight>";
          }
          const glyph = mirror.get(i) ?? c.glyph;
          if (prefix) assert(rtlCodes.has(glyph), key + glyph);
          out += prefix ? (embedded.get(i) ?? rtlCodes.get(glyph)) : glyph;
        }
        return out + (marked ? "</highlight>" : "");
      })
      .join("\n");
  }
  return (
    prefix +
    body
      .split(/(\n|\[i2s_.*?\]|<\/?(?:align|b)[^>]*>)/g)
      .map(part)
      .join("") +
    suffix
  );
}
