import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";

const data = readFileSync(
  homedir() +
    "/Library/Application Support/Steam/steamapps/common/Truberbrook/Truberbrook.app/Contents/Resources/Data/resources.assets"
);
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
for (let i = data.indexOf("LocaObjectName$"); i >= 0; i = data.indexOf("LocaObjectName$", i + 1)) {
  const raw = data.subarray(i, i + data.readUInt32LE(i - 4));
  const rows = raw
    .toString()
    .trimEnd()
    .split(/\r?\n/)
    .slice(1)
    .map((x) => x.split("$"));
  const entries = rows.flatMap(([id, , , text, preview], index) =>
    text || preview ? [{ id, row: index + 2, text, preview }] : []
  );
  console.log(
    i,
    raw.length,
    hash(raw),
    rows.length,
    rows.filter((r) => r.length !== 25).length,
    entries.length,
    new Set(entries.map((e) => e.id)).size,
    entries.filter((e) => e.preview).length
  );
  writeFileSync(
    "source-" + i + ".json",
    JSON.stringify({ asset: hash(data), table: hash(raw), entries }, null, 2)
  );
}
