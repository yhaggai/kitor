import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
export const windows = !!process.env.KITOR_FIRST_TREE_WINDOWS_ROOT;
export const game = windows
  ? resolve(process.env.KITOR_FIRST_TREE_WINDOWS_ROOT!)
  : join(
      homedir(),
      "Library/Application Support/Steam/steamapps/common/The First Tree/TheFirstTree.app"
    );
export const data = windows ? "/TheFirstTree_Data" : "/Contents/Resources/Data",
  managed = data + "/Managed/";
const sdkDir = execFileSync("dotnet", ["--list-sdks"], { encoding: "utf8" }).match(
  /9\.0\.100 \[(.+)\]/
)?.[1];
assert(sdkDir);
const compiler = join(sdkDir, "9.0.100/Roslyn/bincore/csc.dll");
const refs = join(sdkDir, "../packs/Microsoft.NETCore.App.Ref/9.0.0/ref/net9.0");
const cecil = join(
  homedir(),
  ".nuget/packages/mono.cecil/0.11.6/lib/netstandard2.0/Mono.Cecil.dll"
);
const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { stdio: "inherit" });
function compile(dst: string, src: string[], dir: string, libs: string[], exe = false) {
  run(
    "dotnet",
    compiler,
    "-nologo",
    "-nostdlib",
    "-deterministic",
    "-optimize+",
    exe ? "-target:exe" : "-target:library",
    "-out:" + dst,
    ...libs.map((lib) => "-r:" + resolve(dir, lib)),
    ...src
  );
}
export function stage(app: string, src: string[], hooks: Record<string, string[]>) {
  assert(app.startsWith(resolve("out") + "/") && !existsSync(app + "/.original"));
  if (windows) {
    mkdirSync(app + managed, { recursive: true });
    mkdirSync(app + data + "/StreamingAssets", { recursive: true });
  } else if (!existsSync(app)) run("cp", "-cR", game, app);
  const original = game + managed,
    dest = app + managed;
  const hashes: Record<string, string> = windows
    ? {
        "Assembly-CSharp": "2bb95aaeabe3e26517160f5fc4584b5b69e273e8e384a7c2ffc5269cfbb9cb49",
        "Assembly-CSharp-firstpass":
          "2a036af231eeb9f49210d6faf009fab6df422d1fef8da093c46af03292a2d079",
      }
    : {
        "Assembly-CSharp": "7547e0b84e1dca7609b434f68baca6acef9fcadd95bf324d2d44b6e8f7bf7bbf",
        "Assembly-CSharp-firstpass":
          "9fede476aa1f8f5c66f66af16d5a78acd71c3bc78207c91593294ba7353429f9",
      };
  for (const [name, hash] of Object.entries(hashes))
    assert.equal(
      createHash("sha256")
        .update(readFileSync(original + name + ".dll"))
        .digest("hex"),
      hash
    );
  copyFileSync(cecil, "out/Mono.Cecil.dll");
  compile(
    "out/Hook.dll",
    ["Hook.cs"],
    refs,
    [...readdirSync(refs).filter((f) => f.endsWith(".dll")), cecil],
    true
  );
  writeFileSync(
    "out/Hook.runtimeconfig.json",
    JSON.stringify({
      runtimeOptions: {
        tfm: "net9.0",
        framework: { name: "Microsoft.NETCore.App", version: "9.0.0" },
      },
    })
  );
  const plugin = dest + "TreeHebrew.dll";
  compile(
    plugin,
    src,
    original,
    readdirSync(original).filter((f) =>
      /^(mscorlib|System(\.Core)?|Assembly-CSharp(-firstpass)?|UnityEngine(\..+)?)\.dll$/.test(f)
    )
  );
  for (const [name, specs] of Object.entries(hooks))
    run("dotnet", "out/Hook.dll", original + name + ".dll", plugin, dest + name + ".dll", ...specs);
  copyFileSync("out/subtitles_he.xml", app + data + "/StreamingAssets/subtitles_he.xml");
}
