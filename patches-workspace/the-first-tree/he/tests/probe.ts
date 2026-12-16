import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { game, stage } from "../stage.ts";

const app = resolve("out/TreeLab.app");
stage(app, ["tests/Probe.cs"], { "Assembly-CSharp": ["settingsMenu:Awake:Probe:Boot"] });
for (const file of ["/Contents/Resources/Data/globalgamemanagers", "/Contents/Info.plist"]) {
  const bytes = readFileSync(game + file);
  const index = bytes.indexOf("David Wehle");
  assert(index >= 0);
  bytes.write("Tree Lab HE", index);
  writeFileSync(app + file, bytes);
}
