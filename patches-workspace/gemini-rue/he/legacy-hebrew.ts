// AGS 3.6.1 in byte mode uses the byte value directly as a glyph code.
export function encode(text: string) {
  const output = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x5d0 && code <= 0x5ea) output.push(code - 0x5d0 + 224);
    else if ("׳©–־’".includes(ch)) output.push(200 + "׳©–־’".indexOf(ch));
    else if (code < 128) output.push(code);
    else throw Error(`Unmapped character ${ch} ${code}`);
  }
  return Buffer.from(output);
}

export function remap(font: Buffer) {
  const table = font.indexOf("cmap");
  const cmap = font.readUInt32BE(table + 8);
  const start = cmap + font.readUInt32BE(cmap + 8);
  const read = (offset: number) => font.readUInt16BE(start + offset);
  const count = read(6) / 2;
  if (read(0) !== 4 || read(2) < 544) throw Error("Unexpected Noto cmap");
  function glyph(code: number) {
    for (let i = 0; i < count; i++) {
      if (read(14 + 2 * i) < code) continue;
      const first = read(16 + 2 * count + 2 * i);
      if (code < first) return 0;
      const delta = read(16 + 4 * count + 2 * i);
      const index = 16 + 6 * count + 2 * i;
      const offset = read(index);
      const value = offset ? read(index + offset + 2 * (code - first)) : code;
      return value ? (value + delta) & 65535 : 0;
    }
    return 0;
  }
  const ids = Array.from({ length: 256 }, (_, i) =>
    glyph(i >= 224 && i <= 250 ? i - 224 + 0x5d0 : i)
  );
  Array.from("׳©–־’").forEach((ch, i) => {
    ids[200 + i] = glyph(ch.codePointAt(0) ?? 0) || glyph([39, 67, 45, 45, 39][i]);
  });
  if (ids.slice(224, 251).includes(0)) throw Error("Missing Hebrew glyph");
  const words = [4, 544, 0, 4, 4, 1, 0, 255, 65535, 0, 0, 65535, 0, 1, 4, 0, ...ids];
  words.forEach((value, i) => {
    font.writeUInt16BE(value, start + 2 * i);
  });
  return font;
}
