import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { encode, fields, objects } from "../../truberbrook/he/unity.ts";

// Unity's readable objects can supply literal strings that never appeared in
// the seven localization exports. Keep their original level and object IDs.
export function documents(source: string) {
  const result: { file: string; id: number; title: string; subtitle: string; body: string }[] = [];
  for (const file of readdirSync(source)
    .filter((f) => /^level\d+$/.test(f))
    .sort()) {
    for (const { id, data, type } of objects(readFileSync(join(source, file)))) {
      if (type !== 114 || data.readInt32LE(20) !== 1138) continue;
      const [title, subtitle] = fields(data, 36, 2);
      const offset = 36 + encode(title).length + encode(subtitle).length + 40;
      const [, body] = fields(data, offset, 2);
      assert.notEqual(body, undefined, file + "#" + id);
      if (title || subtitle || body) result.push({ file, id, title, subtitle, body });
    }
  }
  assert.equal(result.length, 97);
  assert.equal(new Set(result.map((d) => d.body).filter(Boolean)).size, 36);
  return result;
}
export function supplementalKeys(source: string, known: Set<string>) {
  const extra = new Map<string, string[]>();
  for (const { file, id, title, subtitle, body } of documents(source)) {
    for (const [field, text] of Object.entries({ title, subtitle, body })) {
      if (!text || known.has(text)) continue;
      const ids = extra.get(text) ?? [];
      ids.push(file + ":" + id + ":" + field);
      extra.set(text, ids);
    }
  }
  return extra;
}
