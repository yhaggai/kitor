import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

export interface ArchiveEntry {
  offset: number;
  storedSize: number;
  size: number;
  compression: number;
}

function readAt(fd: number, size: number, offset: number): Buffer {
  const data = Buffer.allocUnsafe(size);
  let bytes = 0;
  while (bytes < size) {
    const read = readSync(fd, data, bytes, size - bytes, offset + bytes);
    if (!read) throw new Error(`Truncated archive at offset ${offset + bytes}`);
    bytes += read;
  }
  return data;
}

export function readIndex(fd: number): Map<string, ArchiveEntry> {
  const header = readAt(fd, 36, 0);
  if (header.toString("ascii", 0, 4) !== "KAPL" || header.readFloatLE(4) !== 1.5) {
    throw new Error("Expected a Full Throttle KAPL 1.5 archive");
  }
  const entriesAt = header.readUInt32LE(8);
  const offsetsAt = header.readUInt32LE(12);
  const namesAt = header.readUInt32LE(16);
  const dataAt = header.readUInt32LE(20);
  const offsetSize = header.readUInt32LE(24);
  const namesSize = header.readUInt32LE(32);
  const count = offsetSize / 4;
  const archiveSize = fstatSync(fd).size;
  if (!Number.isInteger(count) || entriesAt < 36 || entriesAt + count * 24 !== offsetsAt) {
    throw new Error("Invalid archive entry table");
  }
  if (
    offsetsAt + offsetSize !== namesAt ||
    namesAt + namesSize !== dataAt ||
    dataAt > archiveSize
  ) {
    throw new Error("Invalid archive name table");
  }
  const names = readAt(fd, namesSize, namesAt).toString("latin1").split("\0");
  if (names.length !== count + 1 || names.pop() !== "") {
    throw new Error("Archive name count does not match its entry count");
  }
  const table = readAt(fd, count * 24, entriesAt);
  const entries = new Map<string, ArchiveEntry>();
  for (const [index, originalName] of names.entries()) {
    const name = originalName.toLowerCase();
    const at = index * 24;
    const offset = dataAt + Number(table.readBigUInt64LE(at));
    const storedSize = table.readUInt32LE(at + 12);
    const size = table.readUInt32LE(at + 16);
    const compression = table.readUInt32LE(at + 20);
    if (
      !name ||
      entries.has(name) ||
      !Number.isSafeInteger(offset) ||
      offset + storedSize > archiveSize
    ) {
      throw new Error(`Invalid archive entry ${originalName}`);
    }
    entries.set(name, { offset, storedSize, size, compression });
  }
  return entries;
}

export function readEntry(fd: number, entry: ArchiveEntry): Buffer {
  const stored = readAt(fd, entry.storedSize, entry.offset);
  const data = entry.compression
    ? inflateRawSync(stored, { maxOutputLength: Math.max(1, entry.size) })
    : stored;
  if (data.length !== entry.size)
    throw new Error(`Unexpected decoded size at offset ${entry.offset}`);
  return data;
}

export function withArchive<T>(
  path: string,
  work: (fd: number, index: Map<string, ArchiveEntry>) => T
): T {
  const fd = openSync(path, "r");
  try {
    return work(fd, readIndex(fd));
  } finally {
    closeSync(fd);
  }
}
