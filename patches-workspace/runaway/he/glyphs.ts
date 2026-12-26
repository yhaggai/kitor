import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

const dir = "renderer/evidence";
mkdirSync(dir, { recursive: true });
const binary = join(mkdtempSync(join(tmpdir(), "runaway-glyphs-")), "sheet");
execFileSync("swiftc", [
  "-module-cache-path",
  join(tmpdir(), "runaway-swift-cache"),
  "renderer/Sheet.swift",
  "-o",
  binary,
]);
for (const size of [20, 30]) {
  const clusters = new Set(Array.from("אבגדהוזחטיךכלםמןנסעףפץצקרשת"));
  for (const file of size === 20 ? ["catalog", "dialogue"] : ["chapters"]) {
    const rows: { translation: string }[] = parse(readFileSync(file + ".csv"), { columns: true });
    for (const row of rows) {
      for (const cluster of row.translation.match(/[א-ת]\p{M}*/gu) ?? []) clusters.add(cluster);
    }
  }
  const list = [...clusters].sort();
  execFileSync(binary, [String(size), join(dir, "glyphs-" + size)], {
    input: list.join("\n"),
    stdio: ["pipe", "inherit", "inherit"],
  });
}
