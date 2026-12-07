import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decompress } from "compress-utils/bz2/decompress";
import { convertGraft, convertVPatch } from "./convert_legacy_delta";

function numbers(...values: number[]) {
  const bytes = Buffer.alloc(8 * values.length);
  values.forEach((value, index) => {
    const sign = value < 0 ? 1n << 63n : 0n;
    bytes.writeBigUInt64LE(BigInt(Math.abs(value)) | sign, index * 8);
  });
  return bytes;
}

function u32(value: number) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(value);
  return bytes;
}

function vpatchVariant(original: number, installed: number) {
  const operations = Buffer.concat([
    Buffer.from([5, 2, 88, 89, 1, 3]),
    u32(5),
    Buffer.from([1, 2]),
    u32(1),
    Buffer.from([255]),
    Buffer.alloc(8),
  ]);
  return Buffer.concat([
    u32(4),
    Buffer.alloc(16, original),
    Buffer.alloc(16, installed),
    u32(operations.length),
    operations,
  ]);
}

async function sections(patch: Buffer, size: number) {
  expect(patch.toString("ascii", 0, 8)).toBe("BSDIFF40");
  expect(patch.readBigUInt64LE(24)).toBe(BigInt(size));
  const diff = 32 + Number(patch.readBigUInt64LE(8));
  const extra = diff + Number(patch.readBigUInt64LE(16));
  return Promise.all(
    [patch.subarray(32, diff), patch.subarray(diff, extra), patch.subarray(extra)].map(
      async (bytes) => Buffer.from(await decompress(bytes))
    )
  );
}

test("converts interleaved Graft data with a negative seek", async () => {
  const raw = Buffer.concat([
    numbers(3, 2, -2),
    Buffer.from([1, 2, 3, 88, 89]),
    numbers(2, 1, 0),
    Buffer.from([4, 5, 33]),
  ]);
  expect(await sections(await convertGraft(raw), 8)).toEqual([
    numbers(3, 2, -2, 2, 1, 0),
    Buffer.from([1, 2, 3, 4, 5]),
    Buffer.from("XY!"),
  ]);
});

test("converts VPatch copies, literals and timestamps", async () => {
  const raw = Buffer.concat([Buffer.from("VPAT"), u32(0x80000001), vpatchVariant(1, 2)]);
  const { original_md5, installed_md5, patch } = await convertVPatch(raw);
  expect(original_md5).toBe("01".repeat(16));
  expect(installed_md5).toBe("02".repeat(16));
  expect(await sections(patch, 7)).toEqual([
    numbers(0, 2, 5, 3, 0, -7, 2, 0, 0),
    Buffer.alloc(5),
    Buffer.from("XY"),
  ]);
});

test("preserves an initial seek-only control record and an empty extra section", async () => {
  const control = numbers(0, 0, 4, 3, 0, 0);
  const raw = Buffer.concat([control, Buffer.alloc(3)]);
  expect(await sections(await convertGraft(raw), 3)).toEqual([
    control,
    Buffer.alloc(3),
    Buffer.alloc(0),
  ]);
});

test("rejects truncated data", async () => {
  await expect(convertGraft(Buffer.alloc(23))).rejects.toThrow("Truncated");
  await expect(convertGraft(Buffer.concat([numbers(4, 0, 0), Buffer.from("X")]))).rejects.toThrow(
    "Truncated"
  );
  const header = Buffer.concat([Buffer.from("VPAT"), u32(0x80000001)]);
  await expect(convertVPatch(header)).rejects.toThrow("Truncated");
  await expect(
    convertVPatch(Buffer.concat([header, vpatchVariant(1, 2).subarray(0, -1)]))
  ).rejects.toThrow("Truncated");
});

test("CLI writes the selected VPatch variant and reports its checksums", async () => {
  const directory = mkdtempSync(join(tmpdir(), "kitor-legacy-delta-"));
  try {
    const input = join(directory, "input.vpat");
    const output = join(directory, "output.bsdiff");
    writeFileSync(
      input,
      Buffer.concat([
        Buffer.from("VPAT"),
        u32(0x80000002),
        vpatchVariant(1, 2),
        vpatchVariant(3, 4),
      ])
    );
    const result = Bun.spawnSync([
      process.execPath,
      join(import.meta.dir, "convert_legacy_delta.ts"),
      "vpatch",
      input,
      output,
      "--variant",
      "1",
    ]);
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout.toString())).toEqual({
      original_md5: "03".repeat(16),
      installed_md5: "04".repeat(16),
      variant: 1,
    });
    const [, diff, extra] = await sections(readFileSync(output), 7);
    expect(diff).toEqual(Buffer.alloc(5));
    expect(extra.toString()).toBe("XY");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
