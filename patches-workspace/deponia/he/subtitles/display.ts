import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync("display", { recursive: true });
for (const file of readdirSync("he").filter((f) => f.endsWith(".ass"))) {
  const src = readFileSync("he/" + file, "utf8");
  assert(!src.includes("\u200f"));
  const style = src.split("\n").find((l) => l.startsWith("Style:"))!;
  const fields = style.split(",");
  assert.equal(fields[5], "&H00FFFFFF");
  fields[5] = "&H00000000";
  fields[6] = "&H88000000";
  fields[16] = "0.4";
  fields[17] = "0.5";
  const variant = src
    .replace(style, fields.join(","))
    .replace(/^(Dialogue: (?:[^,]*,){9})(.*)$/gm, "$1\u200f$2\u200f");
  const path = "display/" + file;
  writeFileSync(path, variant);
  const readback = readFileSync(path, "utf8");
  assert.equal(readback.replaceAll("\u200f", "").replace(fields.join(","), style), src);
  assert.equal(
    (readback.match(/\u200f/g) ?? []).length,
    2 * (src.match(/^Dialogue:/gm) ?? []).length
  );
}
