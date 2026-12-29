import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unpack } from "./archive.ts";
import { edition } from "./edition.ts";
import { layout } from "./layout.ts";

const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
type Op = { offset: number; length: number } | { hex: string };
export function recipe(source: Buffer, target: Buffer) {
  const operations: Op[] = [];
  const literal = (bytes: Buffer) => {
    if (bytes.length) operations.push({ hex: bytes.toString("hex") });
  };
  function copy(offset: number, length: number) {
    assert(offset >= 0 && offset + length <= source.length);
    if (length) operations.push({ offset, length });
  }
  let cursor = 0;
  assert(target.length > source.length);
  for (let i = 0; i < source.length; i += 65536) {
    const end = Math.min(i + 65536, source.length);
    if (source.subarray(i, end).equals(target.subarray(i, end))) continue;
    for (let j = i; j < end; j++) {
      if (source[j] === target[j]) continue;
      copy(cursor, j - cursor);
      const first = j;
      while (
        j < end &&
        (source[j] !== target[j] ||
          (target[j] === 255 && j + 1 < end && source[j + 1] !== target[j + 1]))
      )
        j++;
      literal(target.subarray(first, j));
      cursor = j;
    }
  }
  copy(cursor, source.length - cursor);
  cursor = source.length;
  const original = unpack(source);
  // Reuse the player's original bitmap shapes, even inside appended fonts.
  for (const [name, { bytes: font }] of unpack(target)) {
    if (!name.endsWith(".wfn")) continue;
    const base = original.get(name)!.bytes;
    const offset = base.byteOffset - source.byteOffset;
    assert.equal(font.byteOffset - target.byteOffset, cursor);
    const table = base.readUInt16LE(15);
    copy(offset, 15);
    literal(font.subarray(15, 17));
    copy(offset + 17, table - 17);
    let next = table;
    if (/^agsfnt[017]\.wfn$/.test(name)) {
      for (let n = 33; n <= 126; n++) {
        const p = base.readUInt16LE(table + 2 * n);
        const w = base.readUInt16LE(p),
          h = base.readUInt16LE(p + 2);
        if (!w || !h) continue;
        const stride = Math.ceil(w / 8);
        const start = next + 4 + 2 * stride;
        literal(font.subarray(next, start));
        copy(offset + p + 4, h * stride);
        next = start + h * stride;
      }
    }
    literal(font.subarray(next));
    cursor += font.length;
  }
  assert.equal(cursor, target.length);
  let pos = 0;
  for (const op of operations) {
    const bytes =
      "hex" in op ? Buffer.from(op.hex, "hex") : source.subarray(op.offset, op.offset + op.length);
    assert(target.subarray(pos, pos + bytes.length).equals(bytes));
    pos += bytes.length;
  }
  assert.equal(pos, target.length);
  return Buffer.from(
    `${JSON.stringify({
      schema_version: 1,
      input_sha256: hash(source),
      output_size: pos,
      operations,
    })}\n`
  );
}
if (import.meta.main) {
  const root = process.argv[2];
  assert(root, "Supply original Steam Resources directory or Windows folder with --windows");
  const { archive, platform } = edition(root);
  const input = readFileSync(join(root, archive));
  const config = readFileSync(join(root, "acsetup.cfg"));
  assert.equal(hash(input), "fa3eef90277fa9c918ea6f53e8edc47810361d16544eb1d3f80cef1b2d2346be");
  assert.equal(hash(config), "971e9ee5b180140824e75f7029f0cd7f544497bad586dffab2ba2fc6e4e1c966");
  const build = "local-play/Primordia.app/Contents/Resources";
  const output = readFileSync(join(build, "ac2game.dat"));
  const tra = readFileSync("Hebrew.tra");
  assert(tra.equals(readFileSync(join(build, "Hebrew.tra"))));
  const settings = Buffer.from(config.toString().replace(/^translation=$/m, "translation=Hebrew"));
  assert(!settings.equals(config));
  mkdirSync("payload", { recursive: true });
  function asset(name: string, b: Buffer) {
    const path = `payload/${name}`;
    writeFileSync(path, b);
    return { path, sha256: hash(b) };
  }
  const originalLayout = readFileSync(join(root, "ENGV.tmp"));
  const { data, delta } = layout(originalLayout);
  assert(data.equals(readFileSync(join(build, "ENGV.tmp"))));
  const files = [
    {
      path: "ENGV.tmp",
      operation: "modify",
      original_sha256: hash(originalLayout),
      installed_sha256: hash(data),
      source: { kind: "reconstruct", input: "ENGV.tmp", ...asset("layout.json", delta) },
    },
    {
      path: archive,
      operation: "modify",
      original_sha256: hash(input),
      installed_sha256: hash(output),
      source: {
        kind: "reconstruct",
        input: archive,
        ...asset("archive.json", recipe(input, output)),
      },
    },
    {
      path: "acsetup.cfg",
      operation: "modify",
      original_sha256: hash(config),
      installed_sha256: hash(settings),
      source: { kind: "copy", ...asset("acsetup.cfg", settings) },
    },
    {
      path: "Hebrew.tra",
      operation: "install",
      installed_sha256: hash(tra),
      source: { kind: "copy", ...asset("Hebrew.tra", tra) },
    },
  ];
  const version = "0.2.4";
  writeFileSync(
    `patch.${platform}.candidate.json`,
    `${JSON.stringify(
      {
        schema_version: 1,
        release_revision: 1,
        scummvm_id: "primordia",
        language: "he",
        version,
        filename: `primordia-he-${version}.zip`,
        platforms: { [platform]: { files } },
      },
      null,
      2
    )}\n`
  );
}
