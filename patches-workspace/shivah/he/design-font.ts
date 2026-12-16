import opentype from "opentype.js";
import { drawings } from "./hebrew-glyphs.ts";

// opentype.js stamps the current time into both head dates. Normalize them
// and repair the SFNT checksums so each checkout produces identical packages.
function stableFont(bytes: Buffer) {
  function sum(data: Buffer) {
    let checksum = 0;
    for (let i = 0; i < data.length; i += 4) {
      let word = 0;
      for (let j = 0; j < 4; j++) word = (word << 8) | (data[i + j] ?? 0);
      checksum = (checksum + word) >>> 0;
    }
    return checksum;
  }
  for (let i = 0; i < bytes.readUInt16BE(4); i++) {
    const entry = 12 + i * 16;
    if (bytes.toString("ascii", entry, entry + 4) !== "head") continue;
    const start = bytes.readUInt32BE(entry + 8);
    const length = bytes.readUInt32BE(entry + 12);
    const epoch = 2082844800n + 1797292800n;
    bytes.writeBigUInt64BE(epoch, start + 20);
    bytes.writeBigUInt64BE(epoch, start + 28);
    bytes.writeUInt32BE(0, start + 8);
    bytes.writeUInt32BE(sum(bytes.subarray(start, start + length)), entry + 4);
    bytes.writeUInt32BE((0xb1b0afba - sum(bytes)) >>> 0, start + 8);
    return bytes;
  }
  throw Error("Generated font has no head table");
}

export function designFont(
  originalBytes: Buffer,
  latinBytes: Buffer,
  slot: number,
  legacy: boolean
) {
  const original = opentype.parse(Uint8Array.from(originalBytes).buffer);
  const body = original.charToGlyph("x").getBoundingBox().y2;
  const unit = Math.max(body * 1.12, original.unitsPerEm * 0.62) / 7;
  const pixelStyle = slot !== 3;
  const glyphs = [new opentype.Glyph({ name: ".notdef", advanceWidth: body })];
  const latin = opentype.parse(Uint8Array.from(latinBytes).buffer);
  const yScale = body / latin.charToGlyph("x").getBoundingBox().y2;
  const characters = legacy
    ? Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index))
    : Array.from(" !-:?.״׳0123456789");
  for (const char of characters) {
    const latinChar = char === "״" ? '"' : char === "׳" ? "'" : char;
    const advanceWidth = original.charToGlyph(latinChar).advanceWidth ?? body;
    const source = latin.charToGlyph(latinChar);
    const xScale = advanceWidth / (source.advanceWidth || latin.unitsPerEm);
    const outline = new opentype.Path();
    for (const command of source.path.commands) {
      if (command.type === "M") outline.moveTo(command.x * xScale, command.y * yScale);
      else if (command.type === "L") outline.lineTo(command.x * xScale, command.y * yScale);
      else if (command.type === "Q") {
        outline.quadraticCurveTo(
          command.x1 * xScale,
          command.y1 * yScale,
          command.x * xScale,
          command.y * yScale
        );
      } else if (command.type === "C") {
        outline.bezierCurveTo(
          command.x1 * xScale,
          command.y1 * yScale,
          command.x2 * xScale,
          command.y2 * yScale,
          command.x * xScale,
          command.y * yScale
        );
      } else outline.close();
    }
    glyphs.push(
      new opentype.Glyph({
        name: "latin" + char.charCodeAt(0),
        unicode: char.charCodeAt(0),
        advanceWidth,
        path: outline,
      })
    );
  }
  for (const [letter, [top, drawing]] of Object.entries(drawings)) {
    const rows = drawing.split("/");
    const outline = new opentype.Path();
    const xScale = unit * (pixelStyle ? 1 : 0.94);
    const overlap = unit * 0.32;
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; ) {
        if (row[x] !== "#") {
          x++;
          continue;
        }
        const start = x;
        while (row[x] === "#") x++;
        const x0 = Math.round((start + 1.2) * xScale - overlap);
        const x1 = Math.round((x + 1.2) * xScale + overlap);
        const y0 = Math.round((top - y - 1) * unit - overlap);
        const y1 = Math.round((top - y) * unit + overlap);
        outline.moveTo(x0, y0);
        outline.lineTo(x0, y1);
        outline.lineTo(x1, y1);
        outline.lineTo(x1, y0);
        outline.close();
      }
    }
    const code = letter.charCodeAt(0);
    glyphs.push(
      new opentype.Glyph({
        name: "hebrew" + code,
        unicode: legacy ? code - 0x5d0 + 224 : code,
        advanceWidth: Math.round((rows[0].length + 3.1) * xScale),
        path: outline,
      })
    );
  }
  return stableFont(
    Buffer.from(
      new opentype.Font({
        familyName: "Shivah Hebrew " + slot + (legacy ? " Byte" : ""),
        styleName: "Regular",
        unitsPerEm: original.unitsPerEm,
        ascender: original.ascender,
        descender: original.descender,
        glyphs,
      }).toArrayBuffer()
    )
  );
}
