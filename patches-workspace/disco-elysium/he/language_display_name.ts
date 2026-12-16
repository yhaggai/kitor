import { strict as assert } from "node:assert";
import { readSerializedFile } from "unity-asset-reader";
import { rewriteFile } from "./unity.ts";

function unityString(value: string) {
  const size = Buffer.byteLength(value);
  const result = Buffer.alloc(4 + Math.ceil(size / 4) * 4);
  result.writeUInt32LE(size);
  result.write(value, 4);
  return result;
}
export function replaceLanguageDisplayName(source: Buffer) {
  const marker = unityString("LanguagesNamesLockit");
  const old = unityString("العربية");
  const changes = new Map<bigint, Buffer>();
  for (const obj of readSerializedFile(source).objects) {
    if (obj.classId !== 114) continue;
    const raw = source.subarray(obj.byteStart, obj.byteStart + obj.byteSize);
    const at = raw.indexOf(old);
    if (at < 0 || !raw.includes(marker)) continue;
    assert.equal(raw.lastIndexOf(old), at, "Duplicate Arabic display name");
    changes.set(
      obj.pathId,
      Buffer.concat([raw.subarray(0, at), unityString("HEBREW"), raw.subarray(at + old.length)])
    );
  }
  assert.equal(changes.size, 1, "Expected one Arabic display name in LanguagesNamesLockit");
  return rewriteFile(source, changes);
}
