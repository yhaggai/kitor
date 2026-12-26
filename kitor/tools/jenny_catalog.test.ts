import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./build_download_packages";

const base = join(ROOT, "patches-workspace/jenny-leclue/he");
const json = (name: string) => JSON.parse(readFileSync(join(base, `${name}.json`), "utf8"));

test("Jenny LeClue translations cover both catalogs and fit the glyph atlas", () => {
  const pointed: Record<string, string> = json("nikud/pointed");
  const manuscript: Record<string, string> = json("nikud/manuscript");
  expect(Object.keys(manuscript)).toHaveLength(9);
  const texts = Object.values(manuscript);
  for (const [name, count] of [
    ["catalog", 5511],
    ["ui-catalog", 1931],
  ] as const) {
    const rows: Record<string, string>[] = json(name);
    expect(rows).toHaveLength(count);
    expect(new Set(rows.map((row) => row.id)).size).toBe(count);
    let translated = 0;
    for (const row of rows) {
      for (const prefix of ["", "alternate_"]) {
        if (!row[`${prefix}en`]) continue;
        const text = row[`${prefix}he`];
        expect(text, row.id).toBeTruthy();
        if (/[א-ת]/u.test(text)) {
          expect(pointed[text], row.id).toBeTruthy();
          texts.push(pointed[text]);
        }
        translated++;
      }
    }
    if (name === "ui-catalog") expect(translated).toBe(1936);
  }
  const clusters = new Set(
    texts.flatMap((text) => text.match(/[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]+/gu) ?? [])
  );
  expect(clusters.size).toBeGreaterThan(0);
  expect(0xe000 + clusters.size - 1).toBeLessThanOrEqual(0xf8ff);
});
