import assert from "node:assert/strict";

/** Locate both fingerprints in the untouched catalog before changing any bytes. */
export function updateCatalog(
  catalog: Buffer,
  replacements: readonly { original: Buffer; installed: Buffer }[]
) {
  const result = Buffer.from(catalog);
  for (const { original, installed } of replacements) {
    assert(
      original.length === 4 && installed.length === 4 && original.readUInt32LE() !== 0,
      "Invalid catalog CRC"
    );
    const offset = catalog.indexOf(original);
    assert(
      offset >= 0 && offset === catalog.lastIndexOf(original),
      "Expected a unique catalog CRC"
    );
    installed.copy(result, offset);
  }
  return result;
}
