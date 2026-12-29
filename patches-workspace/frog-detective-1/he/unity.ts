import { strict as assert } from "node:assert";
import { compressSync } from "lz4-napi";
import {
  type ObjectReader,
  readBundle,
  readSerializedFile,
  type TypeTreeNode,
  type TypeTreeObject,
  type TypeTreeValue,
} from "unity-asset-reader";

// Write only the field types found in the supported Unity 2020 bundles.
export function serialize(reader: ObjectReader, value: TypeTreeObject) {
  const nodes = reader.serializedType?.nodes ?? [];
  assert(nodes.length);
  type Field = { node: TypeTreeNode; children: Field[] };
  let i = 0;
  function field(): Field {
    const node = nodes[i++];
    const children: Field[] = [];
    while (nodes[i]?.level > node.level) children.push(field());
    return { node, children };
  }
  let bytes = Buffer.alloc(reader.byteSize + 1024),
    pos = 0;
  function reserve(size: number) {
    if (pos + size <= bytes.length) return;
    const next = Buffer.alloc(Math.max(bytes.length * 2, pos + size));
    bytes.copy(next);
    bytes = next;
  }
  function write({ node, children }: Field, v: TypeTreeValue) {
    assert(v !== undefined, `Missing ${node.name}`);
    reserve(12);
    const array = children[0]?.node.type === "Array" ? children[0] : undefined;
    if (typeof v === "string" || v instanceof Uint8Array) {
      const data = typeof v === "string" ? Buffer.from(v) : v;
      bytes.writeInt32LE(data.length, pos);
      pos += 4;
      reserve(data.length + 4);
      bytes.set(data, pos);
      pos += data.length;
    } else if (array && Array.isArray(v)) {
      bytes.writeInt32LE(v.length, pos);
      pos += 4;
      for (const item of v) write(array.children[1], item);
    } else if (Array.isArray(v)) {
      assert.equal(node.type, "pair");
      for (const [j, child] of children.entries()) write(child, v[j]);
    } else if (typeof v === "object") {
      for (const child of children) write(child, v[child.node.name]);
    } else {
      switch (node.type) {
        case "bool":
        case "UInt8":
          bytes.writeUInt8(Number(v), pos);
          break;
        case "UInt16":
          bytes.writeUInt16LE(Number(v), pos);
          break;
        case "int":
          bytes.writeInt32LE(Number(v), pos);
          break;
        case "unsigned int":
          bytes.writeUInt32LE(Number(v), pos);
          break;
        case "float":
          bytes.writeFloatLE(Number(v), pos);
          break;
        case "SInt64":
          bytes.writeBigInt64LE(BigInt(v), pos);
          break;
        case "UInt64":
          bytes.writeBigUInt64LE(BigInt(v), pos);
          break;
        default:
          throw new Error(`Unsupported Unity field ${node.type}`);
      }
      pos += node.byteSize;
    }
    if (typeof v === "string" || (node.metaFlag | (array?.node.metaFlag ?? 0)) & 0x4000)
      pos = Math.ceil(pos / 4) * 4;
  }
  write(field(), value);
  return bytes.subarray(0, pos);
}

export type Changes = Map<bigint, Buffer>;
export function rewriteFile(source: Buffer, changes: Changes) {
  const { header, objects } = readSerializedFile(source);
  assert(header.version === 22 && !header.endianess, "Unsupported serialized file");
  const metadata = Buffer.from(source.subarray(0, header.dataOffset));
  // Version 22 stores a contiguous table of (path ID, relative offset, size, type).
  const first = objects[0];
  const record = Buffer.alloc(24);
  record.writeBigInt64LE(first.pathId);
  record.writeBigInt64LE(BigInt(first.byteStart - header.dataOffset), 8);
  record.writeUInt32LE(first.byteSize, 16);
  record.writeInt32LE(first.typeId, 20);
  const table = metadata.indexOf(record);
  assert(table >= 4, "Missing object table");
  let size = 0;
  const chunks: Buffer[] = [metadata];
  const pending = new Set(changes.keys());
  const expected = new Map<bigint, Buffer>();
  for (const [i, obj] of objects.entries()) {
    const at = table + i * 24;
    assert.equal(metadata.readBigInt64LE(at), obj.pathId);
    assert.equal(Number(metadata.readBigInt64LE(at + 8)), obj.byteStart - header.dataOffset);
    assert.equal(metadata.readUInt32LE(at + 16), obj.byteSize);
    const data =
      changes.get(obj.pathId) ?? source.subarray(obj.byteStart, obj.byteStart + obj.byteSize);
    expected.set(obj.pathId, data);
    metadata.writeBigInt64LE(BigInt(size), at + 8);
    metadata.writeUInt32LE(data.length, at + 16);
    const padding = -data.length & 7;
    chunks.push(data, Buffer.alloc(padding));
    size += data.length + padding;
  }
  metadata.writeBigUInt64BE(BigInt(header.dataOffset + size), 24);
  const result = Buffer.concat(chunks);
  for (const obj of readSerializedFile(result).objects) {
    const original = expected.get(obj.pathId);
    assert(original);
    assert(result.subarray(obj.byteStart, obj.byteStart + obj.byteSize).equals(original));
    expected.delete(obj.pathId);
    pending.delete(obj.pathId);
  }
  assert(!expected.size && !pending.size, "Unexpected Unity object inventory");
  return result;
}

// UnityFS v8, inline directory followed by independently compressed 128 KiB blocks.
export function rewriteBundle(source: Buffer, changes: Changes, atlas?: Buffer, target?: string) {
  const { header, files } = readBundle(source);
  assert(header.signature === "UnityFS" && header.version === 8);
  const serialized = files.filter((f) => f.flags & 4 && (!target || f.path === target));
  assert.equal(serialized.length, 1);
  const file = serialized[0];
  file.data = rewriteFile(Buffer.from(file.data), changes);
  if (atlas) files.find((f) => f.path.endsWith(".resS"))!.data = atlas;
  const data = Buffer.concat(files.map((f) => f.data));
  const blocks: Buffer[] = [];
  const entries: Buffer[] = [];
  for (let i = 0; i < data.length; i += 131072) {
    const raw = data.subarray(i, i + 131072);
    // lz4-napi prefixes each block with its size, which Unity stores in the directory.
    const encoded = compressSync(raw);
    assert.equal(encoded.readUInt32LE(), raw.length);
    const compressed = encoded.length - 4 < raw.length;
    const block = compressed ? encoded.subarray(4) : raw;
    const entry = Buffer.alloc(10);
    entry.writeUInt32BE(raw.length);
    entry.writeUInt32BE(block.length, 4);
    entry.writeUInt16BE(compressed ? 2 : 0, 8);
    entries.push(entry);
    blocks.push(block);
  }
  const prefix = Buffer.alloc(20);
  prefix.writeUInt32BE(blocks.length, 16);
  const count = Buffer.alloc(4);
  count.writeUInt32BE(files.length);
  let offset = 0;
  const directory = files.map((f) => {
    const entry = Buffer.alloc(21 + Buffer.byteLength(f.path));
    entry.writeBigUInt64BE(BigInt(offset));
    entry.writeBigUInt64BE(BigInt(f.data.length), 8);
    entry.writeUInt32BE(f.flags, 16);
    entry.write(f.path, 20);
    offset += f.data.length;
    return entry;
  });
  const info = Buffer.concat([prefix, ...entries, count, ...directory]);
  const start = source.indexOf(0, source.indexOf(0, 12) + 1) + 1;
  const head = Buffer.alloc(Math.ceil((start + 20) / 16) * 16);
  source.copy(head, 0, 0, start);
  head.writeUInt32BE(info.length, start + 8);
  head.writeUInt32BE(info.length, start + 12);
  head.writeUInt32BE(0x40, start + 16);
  const output = Buffer.concat([head, info, ...blocks]);
  output.writeBigUInt64BE(BigInt(output.length), start);
  return output;
}
