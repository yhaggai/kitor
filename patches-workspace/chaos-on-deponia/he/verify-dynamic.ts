import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { out } from "./staging.ts";

function readTable(file: string) {
  const rows = readFileSync(join(out, file), "utf8").split("\n").filter(Boolean);
  return new Map(
    rows.map((line) => {
      const separator = line.indexOf("\t");
      assert(separator > 0, file);
      return [line.slice(0, separator), line.slice(separator + 1)] as const;
    })
  );
}
const previous = readTable("prior-values.tsv");
assert.equal(previous.size, 53);
const current = readTable(process.argv[2] ?? "dynamic-menu.tsv");
assert.equal(current.get("done"), "true");
for (const [key, value] of previous) assert.equal(current.get(key), value, key);
assert.equal(current.get("global.startAction"), "function");
assert(
  [...current].some(
    ([key, value]) => key.startsWith("refresh.") && value === "show_main_menu_buttons"
  )
);
console.log("Verified 53 table entries and menu action discovery");
