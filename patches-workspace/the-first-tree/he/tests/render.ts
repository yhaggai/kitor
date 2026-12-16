import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { game } from "../stage.ts";

const app = resolve("out/TreeLab.app");

import { installRuntime } from "../runtime.ts";

installRuntime(app, true);
for (const file of ["/Contents/Resources/Data/globalgamemanagers", "/Contents/Info.plist"]) {
  const bytes = readFileSync(game + file);
  const index = bytes.indexOf("David Wehle");
  assert(index >= 0);
  bytes.write("Tree Lab HE", index);
  writeFileSync(app + file, bytes);
}
