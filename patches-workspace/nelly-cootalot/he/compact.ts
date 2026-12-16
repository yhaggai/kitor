// Steam build 20382796. Keep unmodified UnityFS blocks compressed and byte-identical.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dlopen } from "bun:ffi";

export const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
export const originalBundle = "a712dd5baeb452282dad7fcf7370e01ef54805a2c7eb9732b350468e43e0eb19";
const library = process.env.NELLY_LZ4;
assert(library, "Set NELLY_LZ4 to the official LZ4 1.9.4 x64 DLL");
assert.equal(digest(readFileSync(library)), "ca8bd7ed86182509d4ce6e2c3f0549df9540403bc168006f981d89fa090ef5ec");
const { symbols: lz4 } = dlopen(library, {
  LZ4_decompress_safe: { args: ["ptr", "ptr", "i32", "i32"], returns: "i32" },
  LZ4_compress_default: { args: ["ptr", "ptr", "i32", "i32"], returns: "i32" },
  LZ4_compress_HC: { args: ["ptr", "ptr", "i32", "i32", "i32"], returns: "i32" },
});

function decompress(data: Buffer, length: number) {
  const raw = Buffer.alloc(length);
  assert.equal(lz4.LZ4_decompress_safe(data, raw, data.length, length), length);
  return raw;
}

function compress(data: Buffer, high = false) {
  const out = Buffer.alloc(data.length + Math.floor(data.length / 255) + 16);
  const size = high ? lz4.LZ4_compress_HC(data, out, data.length, out.length, 9)
                    : lz4.LZ4_compress_default(data, out, data.length, out.length);
  assert(size > 0);
  return out.subarray(0, size);
}

const align = (n: number, by: number) => Math.ceil(n / by) * by;
const u64 = (n: number) => {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64BE(BigInt(n));
  return bytes;
};

type Block = { raw: number; code: number; bytes: Buffer };
type Entry = { pos: number; name: string; offset: number; length: number };
type Edit = { at: number; remove: number; data: Buffer };
export type ResourceEdit = { name: string; offset: number; data: Buffer };
export type Asset = {
  file: Entry; id: number; name: string; field: number; record: Buffer;
  metaOffset: number; dataOffset: number; content: Buffer; font: boolean;
};

export class Bundle {
  readonly directory: Buffer;
  readonly files: Entry[] = [];
  readonly blocks: (Block & { pos: number; start: number })[] = [];

  constructor(readonly data: Buffer) {
    assert.equal(data.toString("ascii", 0, 7), "UnityFS");
    assert.equal(Number(data.readBigUInt64BE(30)), data.length);
    assert.equal(data.readUInt32BE(46), 0x243);
    const end = 64 + data.readUInt32BE(38);
    const table = decompress(data.subarray(64, end), data.readUInt32BE(42));
    const count = table.readUInt32BE(16);
    let pos = align(end, 16), start = 0;
    for (let i = 0; i < count; i++) {
      const p = 20 + 10*i;
      const raw = table.readUInt32BE(p), size = table.readUInt32BE(p+4), code = table.readUInt16BE(p+8);
      this.blocks.push({ pos, start, raw, code, bytes: data.subarray(pos, pos+size) });
      pos += size;
      start += raw;
    }
    assert.equal(pos, data.length);
    const dir = this.directory = table.subarray(20 + count*10);
    pos = 4;
    for (let i = 0; i < dir.readUInt32BE(0); i++) {
      const offset = Number(dir.readBigUInt64BE(pos));
      const length = Number(dir.readBigUInt64BE(pos+8));
      const end = dir.indexOf(0, pos+20);
      assert(end >= 0 && offset + length <= start);
      this.files.push({ offset, length, pos, name: dir.toString("utf8", pos+20, end) });
      pos = end+1;
    }
  }

  decode(block: Block) {
    assert([0,2,3].includes(block.code));
    return block.code ? decompress(block.bytes, block.raw) : block.bytes;
  }

  private range(start: number, length: number) {
    const parts: Buffer[] = [];
    for (const b of this.blocks) {
      if (b.start >= start + length) break;
      if (b.start + b.raw <= start) continue;
      parts.push(this.decode(b).subarray(Math.max(0, start-b.start), start+length-b.start));
    }
    const result = Buffer.concat(parts);
    assert.equal(result.length, length);
    return result;
  }

  resourceStart(name: string, offset: number, length: number) {
    const file = this.files.find(f => f.name === name);
    assert(file && file.name.endsWith(".resS"), name);
    assert(offset >= 0 && length > 0 && offset + length <= file.length, name);
    return file.offset + offset;
  }

  resource(name: string, offset: number, length: number) {
    return this.range(this.resourceStart(name, offset, length), length);
  }

  // SerializedFile v22, little endian and without type trees. Only the two
  // files containing the localized Font and TextAsset objects are opened.
  *assets(): Generator<Asset> {
    for (const file of this.files) {
      if (!["resources.assets", "sharedassets0.assets"].includes(file.name)) continue;
      const head = this.range(file.offset, 48);
      assert.equal(head.readUInt32BE(8), 22);
      assert.equal(head[16], 0);
      assert.equal(Number(head.readBigUInt64BE(24)), file.length);
      const dataOffset = Number(head.readBigUInt64BE(32));
      const meta = this.range(file.offset, dataOffset);
      let p = meta.indexOf(0, 48) + 1 + 4;
      assert.equal(meta[p++], 0, "Unexpected type tree");
      const types: number[] = [];
      const typeCount = meta.readUInt32LE(p);
      p += 4;
      for (let i = 0; i < typeCount; i++) {
        const id = meta.readInt32LE(p);
        types.push(id);
        p += 23 + (id === 114 ? 16 : 0);
      }
      const objectCount = meta.readUInt32LE(p);
      p = align(p+4, 4);
      for (let i = 0; i < objectCount; i++, p+=24) {
        const id = Number(meta.readBigInt64LE(p));
        const type = types[meta.readUInt32LE(p+20)];
        const font = type === 128;
        if (!font && !(type === 49 && id >= 493 && id <= 536)) continue;
        const offset = dataOffset + Number(meta.readBigUInt64LE(p+8));
        const length = meta.readUInt32LE(p+16);
        assert(offset + length <= file.length);
        const record = this.range(file.offset+offset, length);
        const nameEnd = 4 + record.readUInt32LE(0);
        const name = record.toString("utf8", 4, nameEnd);
        let field = align(nameEnd, 4);
        // Dynamic fonts have a variable-length array of kerning pairs before m_FontData.
        if (font) field += 64 + 8 * record.readUInt32LE(field+56);
        const size = record.readUInt32LE(field);
        const content = record.subarray(field+4, field+4+size);
        assert.equal(content.length, size);
        yield { file, id, name, field, record, content, dataOffset, metaOffset: file.offset+p+8, font };
      }
    }
  }
}

function replacement(asset: Asset, content: Buffer) {
  const size = Buffer.alloc(4);
  size.writeUInt32LE(content.length);
  return Buffer.concat([
    asset.record.subarray(0, asset.field), size, content,
    Buffer.alloc(align(content.length, 4)-content.length),
    asset.record.subarray(asset.field + 4 + align(asset.content.length, 4)),
  ]);
}

export function rebuild(bundle: Bundle, updates: Map<Asset, Buffer>, resources: readonly ResourceEdit[]) {
  assert.equal(updates.size, 13);
  const directory = Buffer.from(bundle.directory);
  const edits: Edit[] = [];
  // Streamed textures can cross UnityFS block boundaries. Keep the resource
  // length fixed so every texture still resolves at its original offset.
  for (const resource of resources) {
    const start = bundle.resourceStart(resource.name, resource.offset, resource.data.length);
    for (const b of bundle.blocks) {
      const at = Math.max(b.start, start);
      const end = Math.min(b.start+b.raw, start+resource.data.length);
      if (end <= at) continue;
      const data = resource.data.subarray(at-start, end-start);
      if (!data.equals(bundle.decode(b).subarray(at-b.start, end-b.start))) {
        edits.push({ at, remove: data.length, data });
      }
    }
  }
  let shift = 0;
  for (const file of bundle.files) {
    let extra = Buffer.alloc(0);
    for (const [asset, content] of updates) {
      if (asset.file !== file) continue;
      const record = replacement(asset, content);
      const position = align(file.length + extra.length, 8);
      const ref = Buffer.alloc(12);
      ref.writeBigUInt64LE(BigInt(position - asset.dataOffset));
      ref.writeUInt32LE(record.length, 8);
      edits.push({ at: asset.metaOffset, remove: 12, data: ref });
      extra = Buffer.concat([extra, Buffer.alloc(position-file.length-extra.length), record]);
    }
    const size = align(extra.length, 16);
    if (size) {
      edits.push({ at: file.offset+24, remove: 8, data: u64(file.length + size) });
      edits.push({ at: file.offset+file.length, remove: 0, data: Buffer.concat([extra], size) });
    }
    directory.writeBigUInt64BE(BigInt(file.offset+shift), file.pos);
    directory.writeBigUInt64BE(BigInt(file.length+size), file.pos+8);
    shift += size;
  }

  // Work in original coordinates. Insertions split only the touched block.
  edits.sort((a,b) => b.at-a.at);
  const output: Block[] = [];
  for (const b of bundle.blocks) {
    const limit = b.start+b.raw;
    if (!edits.length || edits.at(-1)!.at >= limit) {
      output.push(b);
      continue;
    }
    const parts: Buffer[] = [];
    const raw = bundle.decode(b);
    let cursor = b.start;
    while (edits.length && edits.at(-1)!.at < limit) {
      const edit = edits.pop()!;
      assert(edit.at >= cursor && edit.at + edit.remove <= limit);
      parts.push(raw.subarray(cursor-b.start, edit.at-b.start), edit.data);
      cursor = edit.at+edit.remove;
    }
    parts.push(raw.subarray(cursor-b.start));
    const changed = Buffer.concat(parts);
    for (let p=0; p<changed.length; p+=131072) {
      const chunk = changed.subarray(p, p+131072);
      output.push({ bytes: compress(chunk), raw: chunk.length, code: 2 });
    }
  }
  assert.equal(edits.length, 0);
  const table = Buffer.alloc(20 + 10*output.length);
  table.writeUInt32BE(output.length, 16);
  output.forEach((block,i) => {
    table.writeUInt32BE(block.raw, 20+10*i);
    table.writeUInt32BE(block.bytes.length, 24+10*i);
    table.writeUInt16BE(block.code, 28+10*i);
  });
  const packed = compress(Buffer.concat([table, directory]), true);
  const header = Buffer.from(bundle.data.subarray(0, 64));
  const start = 64 + align(packed.length, 16);
  header.writeBigUInt64BE(BigInt(start + output.reduce((n,b) => n+b.bytes.length, 0)), 30);
  header.writeUInt32BE(packed.length, 38);
  header.writeUInt32BE(table.length + directory.length, 42);
  return Buffer.concat([header, packed, Buffer.alloc(start-64-packed.length), ...output.map(b => b.bytes)]);
}
