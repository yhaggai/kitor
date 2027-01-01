export type SpeechRow = [text: string, width: number, size: number, color: string,
  height: number, style: string, role: string];

export function speechRow(hebrew: string, commentary: boolean, color: string,
    mapping?: {style: string; role: string}): SpeechRow {
  const text = hebrew.replace(/<p(?:a|\d+m?s?)>$/, "");
  if (!text || /[<>{}]/.test(text)) throw Error("Unsupported speech controls");
  return [text, commentary ? 1600 : 790, 32, color, commentary ? 360 : 240,
    mapping?.style ?? "fallback", mapping?.role ?? "unverified"];
}
