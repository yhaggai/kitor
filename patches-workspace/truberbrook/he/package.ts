import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { artwork } from "./artwork.ts";
import { extend } from "./extend.ts";
import { dir } from "./unity.ts";
import { hydrateSourceInputs } from "../../../kitor/tools/hydrate_patch_inputs.ts";

hydrateSourceInputs(new URL("./patch.json", import.meta.url));

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const stage = mkdtempSync("/private/tmp/TruberHE-");
const data = "Truberbrook.app/Contents/Resources/Data/";
const dest = stage + "/TruberHE.app/Contents/Resources/Data/";
mkdirSync(dest + "Managed", { recursive: true });
extend(dest);
execFileSync(process.execPath, ["hooks.ts", stage], { stdio: "inherit" });
type Op = { offset: number; length: number } | { hex: string };
function recipe(old: Buffer, next: Buffer, atlas: boolean) {
  const operations: Op[] = [];
  if (atlas) {
    const n = 2048 ** 2;
    const offset = old.indexOf(next.subarray(-n));
    assert(
      offset >= 0 && next.length === old.length + n * 2 && next.subarray(0, old.length).equals(old)
    );
    operations.push(
      { offset: 0, length: old.length },
      { hex: next.toString("hex", old.length, old.length + n) },
      { offset, length: n }
    );
  } else {
    const index = new Map<number, number>();
    for (let p = 0; p + 6 <= old.length; p += 3) index.set(old.readUIntLE(p, 6), p);
    let start = 0;
    for (let i = 0; i + 12 <= next.length; ) {
      const pos = index.get(next.readUIntLE(i, 6));
      if (pos === undefined) {
        i++;
        continue;
      }
      let n = 6;
      while (i + n < next.length && next[i + n] === old[pos + n]) n++;
      if (n < 12) {
        i++;
        continue;
      }
      if (start < i) operations.push({ hex: next.toString("hex", start, i) });
      operations.push({ offset: pos, length: n });
      i += n;
      start = i;
    }
    if (start < next.length) operations.push({ hex: next.toString("hex", start) });
  }
  const bytes = Buffer.from(
    JSON.stringify({
      schema_version: 1,
      input_sha256: sha(old),
      output_size: next.length,
      operations,
    })
  );
  assert(bytes.length < 16 * 1024 ** 2 && operations.length < 200000);
  assert(
    Buffer.concat(
      operations.map((o) =>
        "hex" in o ? Buffer.from(o.hex, "hex") : old.subarray(o.offset, o.offset + o.length)
      )
    ).equals(next)
  );
  return bytes;
}
const files = [
  "sharedassets0.assets",
  "sharedassets0.assets.resS",
  "Managed/Assembly-CSharp.dll",
  "Managed/HebrewRuntime.dll",
  "TruberHE.bin",
  "TruberHE-OFL.txt",
  "TruberArt.bin",
].map((name, i) => {
  const path = data + name;
  const next = i === 6 ? artwork() : readFileSync(i === 5 ? "fonts/OFL.txt" : dest + name);
  const old = i < 3 ? readFileSync(dir + name) : null;
  const bytes = old ? recipe(old, next, name.endsWith(".resS")) : next;
  const asset = "payload/" + name + (old ? ".json" : "");
  mkdirSync(dirname(asset), { recursive: true });
  writeFileSync(asset, bytes);
  return {
    path,
    operation: old ? "modify" : "create",
    original_sha256: old ? sha(old) : undefined,
    installed_sha256: sha(next),
    source: {
      kind: old ? "reconstruct" : "copy",
      input: old ? path : undefined,
      path: asset,
      sha256: sha(bytes),
    },
  };
});
const version = "0.1.0-beta.4";
const manifest = {
  schema_version: 1,
  release_revision: 1,
  scummvm_id: "truberbrook",
  language: "he",
  version,
  filename: "truberbrook-he-" + version + ".zip",
  platforms: { osx: { files } },
};
writeFileSync("patch.osx.candidate.json", JSON.stringify(manifest, null, 2) + "\n");
execFileSync(
  "bun",
  [
    "../../../kitor/tools/build_patch_packages.ts",
    "--platform",
    "osx",
    "--output",
    "dist",
    "patch.osx.candidate.json",
  ],
  { stdio: "inherit" }
);
