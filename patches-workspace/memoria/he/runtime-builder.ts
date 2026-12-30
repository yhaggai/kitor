import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { validateLine } from "./controls.ts";

export type Translation = { key: string; english: string; hebrew: string };

export function buildRuntime(source: string, dest: string, rows: Translation[], setup: string) {
  const base = readFileSync(source);
  assert.equal(
    createHash("sha256").update(base).digest("hex"),
    "5d5ac8fc3633c2f9f410cca11799b55b8b006f1f4dfa16d0842f44fe2f37f050"
  );
  const quote = (s: string) => JSON.stringify(s);
  const changes: string[] = [];
  assert.equal(new Set(rows.map((x) => x.key)).size, rows.length);
  for (const { key, english, hebrew } of rows) {
    assert(/^text\/[1-9]\d*\/[1-9]\d*$/.test(key));
    validateLine(key, english, hebrew);
    changes.push("[" + quote(key) + "]={" + quote(english) + "," + quote(hebrew) + "}");
  }
  const body = readFileSync(new URL("./traverse.lua", import.meta.url), "utf8");
  const lua =
    "\n-- MEMORIA DISCOVERY\ndo\n" +
    setup +
    "\nlocal function collect()\nlocal changes={" +
    changes.join(",") +
    "}\n" +
    body +
    "\nend\n" +
    readFileSync(new URL("./renderer/apply.lua", import.meta.url), "utf8") +
    "\nend\n";
  writeFileSync(dest, Buffer.concat([base, Buffer.from(lua)]), { flag: "wx" });
}
