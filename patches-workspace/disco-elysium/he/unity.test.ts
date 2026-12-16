import assert from "node:assert/strict";
import { test } from "node:test";
import { readSerializedFile } from "unity-asset-reader";
import { replaceLanguageDisplayName } from "./language_display_name.ts";
import { rewriteFile } from "./unity.ts";

function encoded(text: string) {
  const bytes = Buffer.from(text);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(bytes.length);
  return Buffer.concat([size, bytes, Buffer.alloc(-bytes.length & 3)]);
}

// Minimal Unity 2020 file with two MonoBehaviours and stripped type trees.
function fixture(...names: string[]) {
  const content = Buffer.concat([encoded("LanguagesNamesLockit"), ...names.map(encoded)]);
  const other = encoded("العربية");
  const offset = Math.ceil(content.length / 8) * 8;
  const header = Buffer.alloc(256);
  header.writeUInt32BE(22, 8);
  header.writeUInt32BE(208, 20);
  header.writeBigUInt64BE(BigInt(256 + offset + other.length), 24);
  header.writeBigUInt64BE(256n, 32);
  let pos = 48;
  pos += header.write("2020.3.12f1\0", pos);
  pos = header.writeInt32LE(19, pos);
  pos = header.writeUInt8(0, pos);
  pos = header.writeInt32LE(1, pos);
  pos = header.writeInt32LE(114, pos);
  pos += 35; // flags, script index, script ID, type hash
  pos = header.writeInt32LE(2, pos);
  pos = Math.ceil(pos / 4) * 4;
  for (const [id, start, size] of [
    [1, 0, content.length],
    [2, offset, other.length],
  ]) {
    pos = header.writeBigInt64LE(BigInt(id), pos);
    pos = header.writeBigInt64LE(BigInt(start), pos);
    pos = header.writeUInt32LE(size, pos);
    pos = header.writeInt32LE(0, pos);
  }
  return Buffer.concat([header, content, Buffer.alloc(offset - content.length), other]);
}

test("renaming the RTL slot preserves the other object and relocates it correctly", () => {
  const source = fixture("العربية");
  const output = replaceLanguageDisplayName(source);
  const file = readSerializedFile(output);
  assert.equal(file.header.fileSize, output.length);
  const contents = file.objects.map((o) => output.subarray(o.byteStart, o.byteStart + o.byteSize));
  assert.deepEqual(contents, [
    Buffer.concat([encoded("LanguagesNamesLockit"), encoded("HEBREW")]),
    encoded("العربية"),
  ]);
});
test("rejects missing or ambiguous language names", () => {
  assert.throws(() => replaceLanguageDisplayName(fixture("English")), /Expected one/);
  assert.throws(() => replaceLanguageDisplayName(fixture("العربية", "العربية")), /Duplicate/);
});
test("rejects edits to absent Unity objects", () => {
  assert.throws(
    () => rewriteFile(fixture("English"), new Map([[3n, Buffer.alloc(0)]])),
    /inventory/
  );
});
