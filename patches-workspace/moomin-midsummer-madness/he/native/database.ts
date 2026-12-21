import assert from "node:assert/strict";
import { lines } from "./render.ts";
import { objects, unpack } from "./unity.ts";

function database(file: Buffer, verify: boolean) {
  const { entries, rebuild } = objects(file);
  const matches = entries.filter((e) => e.bytes.subarray(4, 16).toString() === "GameDatabase");
  assert.equal(matches.length, 1);
  const asset = matches[0].bytes;
  const db = JSON.parse(asset.subarray(20, 20 + asset.readUInt32LE(16)).toString());
  for (const { path, en, display } of lines) {
    let parent = db;
    for (const key of path.slice(0, -1)) parent = parent[key];
    const field = path.at(-1)!;
    assert.equal(parent[field], verify ? display : en, JSON.stringify(path));
    parent[field] = display;
    const slot = parent.data?.en;
    if (slot && "translation" in slot) {
      if (verify) assert.equal(slot.translation, display);
      slot.translation = display;
    }
  }
  const text = Buffer.from(JSON.stringify(db));
  const out = Buffer.alloc(20 + Math.ceil(text.length / 4) * 4);
  asset.copy(out, 0, 0, 16);
  out.writeUInt32LE(text.length, 16);
  text.copy(out, 20);
  return rebuild(entries.map((e) => (e === matches[0] ? out : e.bytes)));
}
export function translate(bundle: Buffer) {
  const src = unpack(bundle);
  const result = src.pack(database(src.file, false));
  database(unpack(result).file, true);
  return result;
}

// Keep both UTF-16 literals exactly the original length so metadata offsets
// and method bodies remain unchanged. Two optional hyphens use ? instead
// of {0,1}. Hyphens outside character classes need no escaping.
export function saves(input: Buffer) {
  const output = Buffer.from(input);
  const start = Buffer.from("(?'save_type'save|autosave)_", "utf16le");
  const end = Buffer.from(".sav", "utf16le");
  let count = 0;
  for (let p = input.indexOf(start); p >= 0; p = input.indexOf(start, p + start.length)) {
    const q = input.indexOf(end, p);
    assert(q > p && q - p < 400);
    const pattern = input.subarray(p, q + end.length).toString("utf16le");
    const fixed = pattern
      .replaceAll("-{0,1}", "-?")
      .replace("\\-", "-")
      .replace("\\-", "-")
      .replace("(?'chapter'\\w+)", "(?'chapter'[\\w\\p{Co}]+)")
      .replace(".sav", "\\.sav$");
    assert.equal(fixed.length, pattern.length);
    output.write(fixed, p, "utf16le");
    count++;
  }
  assert.equal(count, 2);
  return output;
}
