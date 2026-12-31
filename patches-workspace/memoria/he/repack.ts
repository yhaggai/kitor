import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deduplicate } from "./deduplicate.ts";

const [from, to] = process.argv.slice(2);
assert(from && to);
mkdirSync(to);
const assets = join(to, "memoria-he");
mkdirSync(assets);
for (const name of readdirSync(from))
  if (name.endsWith(".json")) copyFileSync(join(from, name), join(to, name));
const previous = join(from, "memoria-he");
for (const name of readdirSync(previous))
  if (name !== "rows.so") copyFileSync(join(previous, name), join(assets, name));
deduplicate(assets);
const script = readFileSync(join(from, "voices_EN.lua"), "utf8");
const start = script.lastIndexOf("local ok,problem=pcall(function()");
assert(start > 0);
const body = script.slice(0, start).replace(from + "/trace.tsv", to + "/trace.tsv");
writeFileSync(
  join(to, "voices_EN.lua"),
  body + readFileSync("renderer/apply.lua", "utf8") + "\nend\n"
);
execFileSync("clang", [
  "-Werror",
  "-arch",
  "x86_64",
  "-fobjc-arc",
  "-fblocks",
  "-bundle",
  "-framework",
  "Cocoa",
  "renderer/menu.m",
  "-o",
  join(assets, "rows.so"),
]);
