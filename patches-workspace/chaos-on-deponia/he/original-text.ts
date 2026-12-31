import { strict as assert } from "node:assert";

// English stays in the user's game. Include an Adler-32 checksum for a
// source drift check, independent of the installer's SHA-256 file checks.
export function checksum(value: string) {
  let a = 1,
    b = 0;
  for (const byte of Buffer.from(value)) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return b * 65536 + a;
}
export function omitOriginals(code: string) {
  let changed = 0;
  const result = code.replace(
    /^(\[\d+\]=\{\d+,)("(?:[^"\\]|\\.)*"),/gm,
    (_, prefix: string, text: string) => {
      changed++;
      return prefix + checksum(JSON.parse(text)) + ",";
    }
  );
  assert(changed > 0 && changed === (code.match(/^\[\d+\]=\{/gm) ?? []).length);
  return result;
}
