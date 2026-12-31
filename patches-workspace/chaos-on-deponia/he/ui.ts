import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { catalog, catalogPath } from "./catalog.ts";
import { lettering } from "./lettering.ts";
import { checksum } from "./original-text.ts";
import { out } from "./staging.ts";

const read = (f: string) => fs.readFileSync(join(out, f), "utf8");
const labels = new Set<number>();
for (const row of read("preview-names.log").split("\n"))
  if (row.startsWith("name-link ")) labels.add(Number(row.split(" ")[3]));
for (const row of read("character-fields.tsv").split("\n"))
  if (row.startsWith("actor\t")) labels.add(Number(row.split("\t")[4]));
const known = new Set(
  ["button", "panel"].flatMap((name) =>
    Array.from(read("renderer/" + name + "-items.lua").matchAll(/^\[(\d+)\]/gm), (m) =>
      Number(m[1])
    )
  )
);
const assets = new Set(
  read("assets/review.tsv")
    .split("\n")
    .map((x) => Number(x.split("\t")[0]))
);
assets.add(122360);
const routes = new Map(
  read("export.tsv")
    .split("\n")
    .filter((x) => x.startsWith("T\t"))
    .map((x) => x.split("\t"))
    .filter((r) => r[4] === "1")
    .map((r) => [Number(r[2]), r[3]!] as const)
);
const mirrors = new Map([
  [63299, 63293],
  [63298, 63293],
  [63295, 63292],
  [63297, 63292],
  [63300, 63294],
  [63301, 63294],
  [113374, 27457],
]);
const rows: string[] = [];
const audit = ["id\tmode\twidth\theight\troute"];
for (const [index, key, source, translation] of catalog(catalogPath, join(out, "export.tsv"))) {
  const id = Number(key);
  if (!assets.has(id) || known.has(id)) continue;
  const route = routes.get(id)!;
  const twin = mirrors.get(id);
  const variable =
    id === 27037 ? "<vs=GameVersion>" : id === 122360 ? "<vs=sys_current_scene_name><p2>" : "";
  const mode = twin
    ? -9
    : variable
      ? -8
      : labels.has(id)
        ? -3
        : /Help-Ch|Help-Start|sys_extras|Cursor enters|Mausbewegung|skipButton|sys_main_menu/.test(
              route
            )
          ? -7
          : -6;
  const text = String(translation)
    .replace("{*}", "")
    .replace(variable, "")
    .replace(/^\s*-\s*/, "")
    .trim();
  assert(!/[<>{}]/.test(text), String(key));
  const mask = variable || (twin ? "{*}" : "") + text.replace(/[^א-ת \r\n\t]/gu, "");
  const image = await lettering(text, "#ffffff", mode === -3 ? 640 : 850);
  const { width, height } = await sharp(image).metadata();
  assert(width <= 865 && height <= 300, String(key));
  const file = "kitor-he/" + createHash("sha256").update(image).digest("hex").slice(0, 24) + ".png";
  fs.writeFileSync(join(out, "renderer", file), image);
  rows.push(
    "[" +
      id +
      "]={" +
      [
        index,
        checksum(String(source)),
        JSON.stringify(mask),
        JSON.stringify(file),
        width,
        height,
        mode,
        twin ?? 0,
      ].join(",") +
      "},"
  );
  audit.push([id, mode, width, height, route].join("\t"));
}
assert.equal(rows.length, 954);
fs.writeFileSync(join(out, "renderer/ui-items.lua"), rows.join("\n") + "\n");
fs.writeFileSync(join(out, "renderer/ui.tsv"), audit.join("\n") + "\n");
