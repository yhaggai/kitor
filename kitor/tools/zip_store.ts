/** Deterministic, uncompressed ZIPs matching Python ZipInfo's 1980 Unix metadata. */
import { closeSync, openSync, renameSync, rmSync, writeSync } from "node:fs";
import { deflateRawSync } from "node:zlib";

const table = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let value = i;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  table[i] = value >>> 0;
}
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function writeStoredZip(destination: string, entries: Map<string, Uint8Array>): void {
  writeZip(destination, entries, false);
}

export function writeZip(
  destination: string,
  entries: Map<string, Uint8Array>,
  deflate: boolean
): void {
  const temporary = `${destination}.tmp`;
  const fd = openSync(temporary, "w");
  try {
    function writeAll(data: Uint8Array): void {
      let position = 0;
      while (position < data.byteLength)
        position += writeSync(fd, data, position, data.byteLength - position);
    }
    let offset = 0;
    const directory: Buffer[] = [];
    for (const [name, data] of [...entries].sort(([a], [b]) =>
      Buffer.compare(Buffer.from(a), Buffer.from(b))
    )) {
      const filename = Buffer.from(name, "utf8");
      const flags = [...name].every((character) => character.charCodeAt(0) < 128) ? 0 : 0x800;
      const size = data.byteLength;
      const payload = deflate ? deflateRawSync(data, { level: 1 }) : data;
      if (size > 0xffffffff || offset + payload.byteLength > 0xffffffff)
        throw new Error("ZIP64 required for large payload");
      const crc = crc32(data);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(flags, 6);
      local.writeUInt16LE(deflate ? 8 : 0, 8);
      local.writeUInt16LE(0x21, 12); // 1980-01-01
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(payload.byteLength, 18);
      local.writeUInt32LE(size, 22);
      local.writeUInt16LE(filename.length, 26);
      writeAll(local);
      writeAll(filename);
      writeAll(payload);

      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(0x0314, 4); // Unix creator, ZIP 2.0
      central.writeUInt16LE(20, 6);
      central.writeUInt16LE(flags, 8);
      central.writeUInt16LE(deflate ? 8 : 0, 10);
      central.writeUInt16LE(0x21, 14);
      central.writeUInt32LE(crc, 16);
      central.writeUInt32LE(payload.byteLength, 20);
      central.writeUInt32LE(size, 24);
      central.writeUInt16LE(filename.length, 28);
      central.writeUInt32LE(0x81a40000, 38); // regular Unix file, mode 0644
      central.writeUInt32LE(offset, 42);
      directory.push(central, filename);
      offset += local.length + filename.length + payload.byteLength;
    }
    const start = offset;
    for (const part of directory) {
      writeAll(part);
      offset += part.length;
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.size, 8);
    end.writeUInt16LE(entries.size, 10);
    end.writeUInt32LE(offset - start, 12);
    end.writeUInt32LE(start, 16);
    writeAll(end);
    closeSync(fd);
    renameSync(temporary, destination);
  } catch (error) {
    try {
      closeSync(fd);
    } catch {
      /* already closed */
    }
    rmSync(temporary, { force: true });
    throw error;
  }
}
