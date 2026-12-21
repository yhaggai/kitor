import assert from "node:assert/strict";
import { objects, unpack } from "./unity.ts";

// Transfer only the four reviewed TMP faces, atlases and materials. A
// platform-specific reference or changed source object must stop the build.
export function fonts(mac: Buffer, windows: Buffer, patched: Buffer, bundle: boolean) {
  const target = bundle ? unpack(mac) : undefined;
  const original = objects(bundle ? unpack(windows).file : windows).entries;
  const donor = objects(bundle ? unpack(patched).file : patched).entries;
  const { entries, rebuild } = objects(target?.file ?? mac);
  const edits = new Map<bigint, Buffer>();
  for (const [i, obj] of original.entries()) {
    const next = donor[i];
    assert.equal(next.id, obj.id);
    if (next.bytes.equals(obj.bytes)) continue;
    const name = obj.bytes.subarray(0, 72).toString();
    assert.match(name, /BalsamiqSans|Pangolin|OpenDyslexic/);
    const dest = entries.find((e) => e.id === obj.id)!.bytes;
    const bytes = Buffer.from(next.bytes);
    if (!bundle && obj.bytes.length > 1000) {
      // MonoBehaviour.m_Script path ID differs in the native player.
      assert(obj.bytes.subarray(0, 20).equals(dest.subarray(0, 20)));
      assert(obj.bytes.subarray(28).equals(dest.subarray(28)));
      dest.copy(bytes, 20, 20, 28);
    } else assert(dest.equals(obj.bytes), String(obj.id));
    edits.set(obj.id, bytes);
  }
  assert.equal(edits.size, bundle ? 12 : 8);
  const parts = entries.map((o) => edits.get(o.id) ?? o.bytes);
  const file = rebuild(parts);
  const reopened = objects(file).entries;
  for (const [i, part] of parts.entries()) assert(reopened[i].bytes.equals(part));
  return target ? target.pack(file) : file;
}
