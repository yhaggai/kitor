import assert from "node:assert/strict";
import { join } from "node:path";
import sharp from "sharp";
import { validateLine } from "../controls.ts";
import type { Translation } from "../runtime-builder.ts";

export async function localized(
  rows: Translation[],
  objects: Map<string, { name: string }>,
  dest: string
) {
  const labels = new Map<string, Translation>();
  for (const r of rows) {
    const name = objects
      .get(r.key)
      ?.name.match(
        /sys_loca: (sys_(?:storylog_text|hinttext|achievement_title|achievement_desc)_[0-9_]+)$/
      )?.[1];
    if (!name || !r.english) continue;
    assert(!labels.has(name), name);
    validateLine(r.key, r.english, r.hebrew);
    labels.set(name, r);
  }
  assert.equal(labels.size, 374);
  const entries: string[] = [];
  const manifest: Record<string, { key: string; image: string; pair?: string }> = {};
  const seen = new Map<string, string>();
  const ids: string[] = [];
  const image = async (id: string, line: string) => {
    const markup = line.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    const { data, info } = await sharp({
      text: {
        text: '<span foreground="white">' + markup + "</span>",
        font: "Times New Roman 30",
        fontfile: "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
        width: 800,
        align: "right",
        spacing: 8,
        rgba: true,
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });
    assert(info.height < 430, id);
    await sharp(data)
      .png()
      .toFile(join(dest, id + ".png"));
    ids.push(id);
  };
  for (const [name, row] of labels) {
    const id = String(6000000 + Number(row.key.split("/")[1]));
    if (seen.has(row.english)) assert.equal(seen.get(row.english), row.hebrew, name);
    seen.set(row.english, row.hebrew);
    manifest[name] = { key: row.key, image: id };
    await image(id, row.hebrew);
    const desc = labels.get(name.replace("_title_", "_desc_"));
    let pair = "nil";
    if (name.includes("_title_") && desc) {
      const code = String(Number(id) + 100000);
      await image(code, row.hebrew + "\n" + desc.hebrew);
      manifest[name]!.pair = code;
      pair = JSON.stringify(code);
    }
    entries.push(
      "[" +
        JSON.stringify(name) +
        "]={" +
        JSON.stringify(id) +
        "," +
        JSON.stringify(row.english) +
        "," +
        pair +
        "}"
    );
  }
  assert.equal(ids.length, 405);
  return { entries: entries.join(","), ids, manifest };
}
