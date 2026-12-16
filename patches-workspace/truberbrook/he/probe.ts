import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { extend } from "./extend.ts";
import { dir } from "./unity.ts";

const root = mkdtempSync("/private/tmp/TruberHE-");
const app = root + "/TruberHE.app";
execFileSync("cp", ["-cR", resolve(dir, "../../.."), app]);
const dest = app + "/Contents/Resources/Data/";
const managers = readFileSync(dir + "globalgamemanagers");
const at = managers.indexOf("Truberbrook");
if (at < 0 || managers.readUInt32LE(at - 4) !== 11) throw Error("product");
managers.write("TruberProbe", at);
writeFileSync(dest + "globalgamemanagers", managers);
execFileSync("plutil", [
  "-replace",
  "CFBundleIdentifier",
  "-string",
  "local.kitor." + root.split("/").pop(),
  app + "/Contents/Info.plist",
]);
extend(dest);
console.log(root);
