/** Repack extracted Graft and VPatch deltas as BSDIFF40. */

import { readFileSync, writeFileSync } from "node:fs";
import { compress } from "compress-utils/bz2/compress";

const signBit = 1n << 63n;

type Control = [diff: number, extra: number, seek: bigint];

class Reader {
  private position = 0;

  private readonly bytes: Buffer;

  constructor(bytes: Buffer) {
    this.bytes = bytes;
  }

  get remaining() {
    return this.bytes.length - this.position;
  }

  take(length: number) {
    if (length > this.remaining) throw new Error("Truncated delta data");
    const start = this.position;
    this.position += length;
    return this.bytes.subarray(start, this.position);
  }

  uint(width = 4) {
    return this.take(width).readUIntLE(0, width);
  }
}

function writeNumber(bytes: Buffer, offset: number, value: bigint) {
  const magnitude = value < 0n ? -value : value;
  if (magnitude >= signBit) throw new Error("BSDIFF40 number out of range");
  bytes.writeBigUInt64LE(value < 0n ? magnitude | signBit : magnitude, offset);
}

async function emit(control: Control[], diff: Buffer, extra: Buffer) {
  const normalized: Control[] = [];
  for (const record of control) {
    const [x, y, seek] = record;
    const previous = normalized.at(-1);
    // A seek-only record can be folded into the preceding record's seek.
    if (x === 0 && y === 0 && previous) previous[2] += seek;
    else if (x || y || seek) normalized.push([...record]);
  }

  const records = Buffer.alloc(normalized.length * 24);
  normalized.forEach(([x, y, seek], index) => {
    writeNumber(records, index * 24, BigInt(x));
    writeNumber(records, index * 24 + 8, BigInt(y));
    writeNumber(records, index * 24 + 16, seek);
  });

  const [c, d, e] = await Promise.all(
    [records, diff, extra].map((bytes) => compress(bytes, { level: 9 }))
  );
  const header = Buffer.alloc(32);
  header.write("BSDIFF40");
  writeNumber(header, 8, BigInt(c.length));
  writeNumber(header, 16, BigInt(d.length));
  writeNumber(header, 24, BigInt(diff.length + extra.length));
  return Buffer.concat([header, c, d, e]);
}

export async function convertGraft(raw: Buffer) {
  const reader = new Reader(raw);
  const control: Control[] = [];
  const diff: Buffer[] = [];
  const extra: Buffer[] = [];
  while (reader.remaining) {
    const header = reader.take(24);
    const x = header.readBigUInt64LE(0);
    const y = header.readBigUInt64LE(8);
    const z = header.readBigUInt64LE(16);
    if (x + y > BigInt(reader.remaining)) throw new Error("Truncated Graft data");
    control.push([Number(x), Number(y), z & signBit ? -(z ^ signBit) : z]);
    diff.push(reader.take(Number(x)));
    extra.push(reader.take(Number(y)));
  }
  return emit(control, Buffer.concat(diff), Buffer.concat(extra));
}

const operationWidths: Readonly<Partial<Record<number, number>>> = {
  1: 1,
  2: 2,
  3: 4,
  5: 1,
  6: 2,
  7: 4,
};

export async function convertVPatch(raw: Buffer, variant = 0) {
  const reader = new Reader(raw);
  if (reader.take(4).toString() !== "VPAT") throw new Error("Invalid VPatch signature");
  const flags = reader.uint();
  if (!(flags & 0x80000000)) throw new Error("Unsupported VPatch format");
  const count = flags & 0xffffff;
  if (!Number.isSafeInteger(variant) || variant < 0 || variant >= count) {
    throw new Error("Variant out of range");
  }

  let selected:
    | {
        original_md5: string;
        installed_md5: string;
        control: Control[];
        diffLength: number;
        extra: Buffer[];
      }
    | undefined;
  for (let index = 0; index < count; index++) {
    const operations = reader.uint();
    const original_md5 = reader.take(16).toString("hex");
    const installed_md5 = reader.take(16).toString("hex");
    const body = new Reader(reader.take(reader.uint()));
    const control: Control[] = [];
    const extra: Buffer[] = [];
    let old = 0;
    let diffLength = 0;
    for (let operation = 0; operation < operations; operation++) {
      const code = body.uint(1);
      if (code === 255) {
        body.take(8); // Timestamp metadata
        continue;
      }
      const width = operationWidths[code];
      if (!width) throw new Error("Unsupported VPatch operation");
      const length = body.uint(width);
      if (!length) throw new Error("Empty VPatch operation");
      if (code <= 3) {
        const offset = body.uint();
        control.push([0, 0, BigInt(offset - old)], [length, 0, 0n]);
        old = offset + length;
        diffLength += length;
      } else {
        control.push([0, length, 0n]);
        extra.push(body.take(length));
      }
    }
    if (body.remaining) throw new Error("VPatch operation count mismatch");
    if (index === variant) selected = { original_md5, installed_md5, control, diffLength, extra };
  }
  if (reader.remaining || !selected) throw new Error("Unexpected VPatch data");
  const { original_md5, installed_md5, control, diffLength, extra } = selected;
  const patch = await emit(control, Buffer.alloc(diffLength), Buffer.concat(extra));
  return { original_md5, installed_md5, variant, patch };
}

async function main(args: string[]) {
  const [format, input, output, option, index] = args;
  if (
    !input ||
    !output ||
    (format !== "graft" && format !== "vpatch") ||
    (args.length !== 3 && (format !== "vpatch" || args.length !== 5 || option !== "--variant"))
  ) {
    throw new Error("Usage: convert_legacy_delta graft|vpatch INPUT OUTPUT [--variant N]");
  }
  const raw = readFileSync(input);
  if (format === "graft") {
    writeFileSync(output, await convertGraft(raw));
  } else {
    if (index !== undefined && !/^\+?\d+$/.test(index)) throw new Error("Invalid variant index");
    const { patch, ...metadata } = await convertVPatch(
      raw,
      index === undefined ? 0 : Number(index)
    );
    writeFileSync(output, patch);
    console.log(JSON.stringify(metadata));
  }
}

if (import.meta.main) await main(process.argv.slice(2));
