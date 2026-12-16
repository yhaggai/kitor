import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
function save(path: string, data: unknown) {
  const bytes = Buffer.from(JSON.stringify(data, null, 2) + "\n");
  writeFileSync(path, bytes);
  return hash(bytes);
}

// RVAs from the Steam 21724823 IL listings. Both .text sections start at RVA 0x2000.
function plan(
  platform: string,
  root: string,
  data: string,
  expected: string,
  ctorRva: number,
  setterRva: number
) {
  const path = data + "/Managed/Assembly-CSharp.dll";
  const input = readFileSync(join(root, path));
  assert.equal(hash(input), expected, "Unsupported " + platform + " assembly");
  const body = (rva: number) => rva - 0x2000 + 0x200 + 12;
  const read = body(ctorRva) + 0x1c8;
  const write = body(setterRva) + 0x2f;
  assert.equal(input[read], 0x72);
  assert.equal(input[read + 11], 0x0c);
  assert.equal(input[write], 0x72);
  assert.equal(input[write + 21], 0x7e);
  assert.equal(input[body(ctorRva) + 0xce], 17); // SystemLanguage.Hebrew
  // Dialog::.cctor: ldc.i4.s 21 followed by nops, leaving stloc.2 intact.
  // Dialog::SetTextLanguage: skip only the PlayerPrefs write. Keep event delivery.
  const output = Buffer.from(input);
  output.fill(0, read, read + 11);
  output.set([0x1f, 21], read);
  output.fill(0, write, write + 21);
  const recipe = "payload/" + platform + ".json";
  const sha256 = save(recipe, {
    schema_version: 1,
    input_sha256: expected,
    output_size: input.length,
    operations: [
      { offset: 0, length: read },
      { hex: output.subarray(read, read + 11).toString("hex") },
      { offset: read + 11, length: write - read - 11 },
      { hex: output.subarray(write, write + 21).toString("hex") },
      { offset: write + 21, length: input.length - write - 21 },
    ],
  });
  return {
    files: [
      {
        path,
        operation: "modify",
        original_sha256: expected,
        installed_sha256: hash(output),
        source: { kind: "reconstruct", input: path, path: recipe, sha256 },
      },
    ],
  };
}

const [, , windows, mac] = process.argv;
assert(windows && mac, "Usage: node build.ts <Windows folder> <OXENFREE.app>");
save("patch.json", {
  schema_version: 1,
  release_revision: 1,
  scummvm_id: "oxenfree",
  language: "he",
  version: "1.0.0",
  filename: "oxenfree-he-1.0.0.zip",
  platforms: {
    windows: plan(
      "windows",
      windows,
      "OXENFREE_Data",
      "ce9cac3ca5752186ac16d148fe433c95824db2df41a0781910fb80e22836aebc",
      0x14a78,
      0x15318
    ),
    osx: plan(
      "osx",
      mac,
      "Contents/Resources/Data",
      "4c246c77a9eb9df2b1549cf99125643c6e17ea7ef5a164f7396d68597a21c217",
      0x14a84,
      0x15324
    ),
  },
});
