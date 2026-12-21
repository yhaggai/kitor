import assert from "node:assert/strict";
import { createRequire } from "node:module";

const lib = createRequire(import.meta.url)("koffi").load(
  process.env.LZ4_LIB ?? "/opt/homebrew/opt/lz4/lib/liblz4.dylib"
);
const compress = lib.func(
  "int LZ4_compress_HC(const void *src, _Out_ void *dst, int srcSize, int capacity, int level)"
);
const decode = lib.func(
  "int LZ4_decompress_safe(const void *src, _Out_ void *dst, int srcSize, int capacity)"
);
const align = (n: number) => Math.ceil(n / 16) * 16;
function decompress(b: Buffer, size: number, flags: number) {
  if (!(flags & 63)) {
    assert.equal(b.length, size);
    return b;
  }
  assert([2, 3].includes(flags & 63));
  const out = Buffer.alloc(size);
  assert.equal(decode(b, out, b.length, size), size);
  return out;
}
// UnityFS v8. The first member is the serialized file, followed by optional resource streams.
export function unpack(b: Buffer) {
  assert.equal(b.subarray(0, 8).toString(), "UnityFS\0");
  assert.equal(b.readUInt32BE(8), 8);
  const p = b.indexOf(0, b.indexOf(0, 12) + 1) + 1;
  assert.equal(Number(b.readBigUInt64BE(p)), b.length);
  const flags = b.readUInt32BE(p + 16),
    len = b.readUInt32BE(p + 8);
  const start = align(p + 20),
    info = flags & 128 ? b.length - len : start;
  const table = decompress(b.subarray(info, info + len), b.readUInt32BE(p + 12), flags);
  let at = flags & 128 ? start : start + len;
  if (flags & 512) at = align(at);
  const chunks: Buffer[] = [],
    encoded: Buffer[] = [];
  let j = 20;
  for (let i = 0; i < table.readUInt32BE(16); i++, j += 10) {
    const size = table.readUInt32BE(j + 4);
    encoded.push(b.subarray(at, at + size));
    chunks.push(
      decompress(b.subarray(at, at + size), table.readUInt32BE(j), table.readUInt16BE(j + 8))
    );
    at += size;
  }
  const raw = Buffer.concat(chunks),
    dir = table.subarray(j);
  assert.equal(dir.readBigUInt64BE(4), 0n);
  const end = Number(dir.readBigUInt64BE(12));
  function pack(file: Buffer) {
    const data = Buffer.concat([file, raw.subarray(end)]);
    const index = Buffer.from(dir);
    let entry = 4;
    for (let i = 0; i < index.readUInt32BE(0); i++) {
      const pos = entry + (i === 0 ? 8 : 0);
      index.writeBigUInt64BE(index.readBigUInt64BE(pos) + BigInt(file.length - end), pos);
      entry = index.indexOf(0, entry + 20) + 1;
    }
    const blocks: Buffer[] = [];
    const meta = Buffer.alloc(20 + 10 * (chunks.length + Math.ceil(data.length / 131072)));
    // Preserve the original compressed resource stream blocks so the delta
    // only needs to ship changes from the modified serialized member.
    let boundary = 0,
      first = 0;
    while (boundary < end) boundary += chunks[first++].length;
    const prefix = boundary + file.length - end;
    for (let k = 0; k < prefix; k += 131072) {
      const block = data.subarray(k, Math.min(k + 131072, prefix)),
        tmp = Buffer.alloc(133000);
      const size = compress(block, tmp, block.length, tmp.length, 9);
      const zip = size > 0 && size < block.length;
      const off = 20 + blocks.length * 10;
      meta.writeUInt32BE(block.length, off);
      meta.writeUInt32BE(zip ? size : block.length, off + 4);
      meta.writeUInt16BE(zip ? 2 : 0, off + 8);
      blocks.push(zip ? tmp.subarray(0, size) : block);
    }
    for (let i = first; i < chunks.length; i++) {
      table.copy(meta, 20 + 10 * blocks.length, 20 + 10 * i, 30 + 10 * i);
      blocks.push(encoded[i]);
    }
    meta.writeUInt32BE(blocks.length, 16);
    const infoSize = 20 + 10 * blocks.length;
    const tableBytes = Buffer.concat([meta.subarray(0, infoSize), index]);
    const packed = Buffer.alloc(tableBytes.length + 1024);
    const length = compress(tableBytes, packed, tableBytes.length, packed.length, 9);
    assert(length > 0);
    const header = Buffer.alloc(start);
    b.copy(header, 0, 0, p);
    header.writeUInt32BE(length, p + 8);
    header.writeUInt32BE(tableBytes.length, p + 12);
    header.writeUInt32BE(0xc2, p + 16);
    const output = Buffer.concat([header, ...blocks, packed.subarray(0, length)]);
    output.writeBigUInt64BE(BigInt(output.length), p);
    assert.deepEqual(unpack(output).raw, data);
    return output;
  }
  return { raw, file: raw.subarray(0, end), pack };
}
// Unity 6 serialized file version 22. Identify the complete object table by
// its count and contiguous aligned extents, without guessing type-tree sizes.
export function objects(file: Buffer) {
  assert.equal(file.readUInt32BE(8), 22);
  assert.equal(Number(file.readBigUInt64BE(24)), file.length);
  const base = Number(file.readBigUInt64BE(32));
  for (let count = 64; count < base - 28; count++) {
    const n = file.readUInt32LE(count),
      pos = Math.ceil((count + 4) / 4) * 4;
    if (n < 2 || pos + n * 24 > base) continue;
    const entries = [];
    let end = 0;
    for (let i = 0; i < n; i++) {
      const k = pos + 24 * i,
        offset = Number(file.readBigUInt64LE(k + 8)),
        size = file.readUInt32LE(k + 16);
      if (offset < end || offset - end >= 16 || offset % 8 || size === 0) break;
      end = offset + size;
      entries.push({
        k,
        id: file.readBigInt64LE(k),
        bytes: file.subarray(base + offset, base + end),
      });
    }
    if (entries.length !== n || end + base > file.length || file.length - end - base >= 16)
      continue;
    function rebuild(parts: Buffer[]) {
      assert.equal(parts.length, n);
      const header = Buffer.from(file.subarray(0, base));
      let offset = 0;
      const result: Buffer[] = [header];
      for (const [i, part] of parts.entries()) {
        const pad = (8 - (offset % 8)) % 8;
        result.push(Buffer.alloc(pad), part);
        offset += pad;
        header.writeBigUInt64LE(BigInt(offset), pos + 24 * i + 8);
        header.writeUInt32LE(part.length, pos + 24 * i + 16);
        offset += part.length;
      }
      header.writeBigUInt64BE(BigInt(base + offset), 24);
      return Buffer.concat(result);
    }
    return { entries, rebuild };
  }
  throw Error("Unsupported Unity object table");
}
