import bidiFactory from "bidi-js";

const bidi = bidiFactory();
export const hebrewSlots = Buffer.from(
  "95a5a7a8b1bcbec2c5c6cbcecfd0d2d5d7d8dddee5ebf0f7f8fd9e",
  "hex"
);
const marks = /[\u0591-\u05bd\u05bf-\u05c2\u05c4\u05c5\u05c7]/gu;

export function unpoint(text: string): string {
  return text.normalize("NFD").replace(marks, "").normalize("NFC");
}

export function visualOrder(text: string): string {
  // Legacy controls such as Shift In are bidi boundary neutrals and the native font has no visible glyph for them.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: The legacy resources contain literal control codes.
  const visible = text.replace(/[\u0000-\u0008\u000e-\u001b\u007f-\u0084\u0086-\u009f]/gu, "");
  return bidi.getReorderedString(visible, bidi.getEmbeddingLevels(visible, "rtl"));
}

export function encodeVisual(text: string): Buffer {
  return Buffer.from(
    text.split("\n").flatMap((line, index) => [
      ...(index ? [10] : []),
      ...Array.from(visualOrder(line), (char) => {
        const code = char.codePointAt(0)!;
        if (code >= 0x05d0 && code <= 0x05ea) return hebrewSlots[code - 0x05d0];
        if (code < 128 || char === "®") return code;
        if (char === "™") return 0x99;
        throw new Error(`Unsupported native glyph ${char} (U+${code.toString(16)})`);
      }),
    ])
  );
}
