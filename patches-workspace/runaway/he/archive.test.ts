import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";

const original = "local/Runaway.app/Contents/Resources/hollywood.dat";
const overlay = "local/he/hollywood.dat";
const member = "runaway/he.dat";
function names(file: string) {
  return execFileSync("unzip", ["-Z1", file], { encoding: "utf8" }).trimEnd().split("\n");
}
function extract(file: string, name: string) {
  return execFileSync("unzip", ["-p", file, name], { maxBuffer: 32 * 1024 * 1024 });
}

test("the overlay adds only the Hebrew member and preserves all 56 original members", () => {
  const base = names(original);
  assert.equal(base.length, 56);
  assert.equal(new Set(base).size, base.length);
  assert(!base.includes(member));
  assert.deepEqual(names(overlay).sort(), [...base, member].sort());
  for (const name of base) {
    assert(extract(overlay, name).equals(extract(original, name)), name);
  }
});

test("all packaged ID and text pairs match the three editable catalogs", () => {
  const expected = new Map<string, string>();
  for (const [file, count] of [
    ["catalog", 2009],
    ["dialogue", 5592],
    ["chapters", 6],
  ] as const) {
    const rows: { id: string; translation: string }[] = parse(readFileSync(file + ".csv"), {
      columns: true,
    });
    assert.equal(rows.length, count, file);
    for (const { id, translation } of rows) {
      assert(!expected.has(id) && translation.trim(), id);
      const prefix = file === "chapters" ? id.split(".")[1] + ". " : "";
      expected.set(id, prefix + translation);
    }
  }
  const data = extract(overlay, member);
  assert.equal(data.toString("utf8", 0, 4), "RWTX");
  assert.equal(data.readUInt16LE(4), 2);
  const count = data.readUInt16LE(6);
  assert.equal(count, expected.size);
  let offset = 8;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function take(length: number) {
    const start = offset;
    offset += length;
    assert(offset <= data.length, "truncated record");
    return decoder.decode(data.subarray(start, offset));
  }
  for (let i = 0; i < count; i++) {
    const idLength = data.readUInt16LE(offset);
    const textLength = data.readUInt16LE(offset + 2);
    offset += 4;
    const id = take(idLength);
    assert.equal(take(textLength), expected.get(id), id);
    expected.delete(id);
  }
  assert.equal(expected.size, 0);
  assert.equal(offset, data.length);
});

test("the historical overlay builder accepts unpointed contributor corrections", () => {
  const directory = mkdtempSync(join(tmpdir(), "runaway-hebrew-test-"));
  try {
    for (const name of ["dialogue.source.csv", "source.en.po"]) {
      copyFileSync(name, join(directory, name));
    }
    const corrections = [
      ["dialogue.csv", "stage202-large.572", "יש למלא את הגיליון הרפואי תחילה."],
      ["catalog.csv", "action.2020.look.1", "מבט על @"],
      ["chapters.csv", "chapter.1", "העירו אותי לפני שאמות"],
    ] as const;
    for (const [file, key, translation] of corrections) {
      const rows: { id: string; source: string; translation: string }[] = parse(
        readFileSync(file),
        {
          columns: true,
        }
      );
      const row = rows.find((entry) => entry.id === key);
      assert(row);
      row.translation = translation;
      writeFileSync(join(directory, file), stringify(rows, { header: true }));
    }
    execFileSync(
      process.execPath,
      [resolve("build.ts"), resolve(original), join(directory, "he")],
      {
        cwd: directory,
      }
    );
    const data = extract(join(directory, "he/hollywood.dat"), member);
    for (const [, , translation] of corrections) assert(data.includes(Buffer.from(translation)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
