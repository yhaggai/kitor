import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readCatalog, root, type Row } from "./catalogRows";

export function translations(rows: Row[] = readCatalog()): Record<string, string> {
  const source: Record<string, [string, string]> = JSON.parse(readFileSync(join(root,"stage/commentary.json"),"utf8"));
  const data: Record<string,string> = {};
  for (const [key, [, en]] of Object.entries(source)) if (!en.trim()) data[key] = "";
  for (const {key, english, hebrew} of rows) {
    if (!key.startsWith("commentary-")) continue;
    const id = key.slice("commentary-".length);
    assert.equal(source[id]?.[1], english, key);
    const prefix = english.match(/^\s*(?:ABK|RS|ALEX): */)?.[0];
    if (prefix) assert(hebrew.startsWith(prefix), key);
    if (!["529.25","529.28"].includes(id)) assert.deepEqual(hebrew.match(/\d+/g), english.match(/\d+/g), key);
    data[id] = hebrew;
  }
  assert.deepEqual(Object.keys(data).sort(),Object.keys(source).sort());
  return data;
}

export function replaceCues(text: string, assetId: number, data: Record<string,string>) {
  let line = -1;
  return text.replace(/[^\r\n]*(?:\r\n?|\n|$)/g, raw => {
    line++;
    if (!raw.startsWith("Dialogue:")) return raw;
    const key = assetId + "." + line;
    assert(Object.hasOwn(data,key), key);
    return raw.replace(/^((?:[^,\r\n]*,){9})[^\r\n]*/, (_,head) => head + data[key]);
  });
}
