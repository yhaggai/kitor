import "./extract.mts";
import "./font.mts";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const [game, stage, dotnet] = process.argv.slice(2);
if (!stage || !dotnet) throw Error("Pass clean game, staged copy and .NET SDK root");
const managed = "Fran Bow_Data/Managed";
const original = join(game, managed, "Assembly-CSharp.dll");
const target = join(stage, managed);
if (realpathSync(target).toLowerCase() === realpathSync(join(game, managed)).toLowerCase())
  throw Error("Refusing to modify the clean copy");
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
if (hash(original) !== "3d2ad82f899118cf36f5c8f8e0244d34e495709c7d1ed3c8bcabb08096656cef")
  throw Error("Unexpected Unity assembly");
const build = resolve("build");
mkdirSync(build, { recursive: true });
const cecil = join(build, "Mono.Cecil.dll");
copyFileSync(join(homedir(), ".nuget/packages/mono.cecil/0.11.6/lib/net40/Mono.Cecil.dll"), cecil);
const compile = (args: string[]) =>
  execFileSync(
    join(dotnet, "dotnet.exe"),
    [
      join(dotnet, "sdk/9.0.320/Roslyn/bincore/csc.dll"),
      "/nologo",
      "/deterministic",
      "/nostdlib",
      "/optimize+",
      ...args,
    ],
    { stdio: "inherit" }
  );
const framework = join(process.env.WINDIR!, "Microsoft.NET/Framework64/v4.0.30319");
const refs = (dir: string, names: string[]) =>
  names.map((name) => "/reference:" + join(dir, name + ".dll"));
const patch = join(build, "Patch.exe");
compile([
  "/out:" + patch,
  "/reference:" + cecil,
  ...refs(framework, ["mscorlib", "System", "System.Core"]),
  "Patch.cs",
]);
const runtime = join(build, "FranHebrew.dll");
execFileSync(process.execPath, ["assets/build.mts"], { stdio: "inherit" });
const index: { key: string }[] = JSON.parse(readFileSync("assets/index.json", "utf8"));
const labels: Record<string, { layer?: boolean }> = JSON.parse(
  readFileSync("assets/labels.json", "utf8")
);
const expected = new Set(
  index.map(({ key }) => key + (labels[key]?.layer ? ".layer" : "") + ".png")
);
if (
  index.length !== 93 ||
  expected.size !== 93 ||
  index.some(({ key }) => !Object.hasOwn(labels, key))
)
  throw Error("Incomplete visual translation inventory");
const verifyLabels = (dir: string) => {
  const files = readdirSync(dir);
  if (files.length !== expected.size || files.some((file) => !expected.has(file)))
    throw Error("Missing or stale visual assets in " + dir);
};
verifyLabels(join(build, "FranLabels"));
compile([
  "/target:library",
  "/out:" + runtime,
  ...refs(join(game, managed), [
    "UnityEngine.ImageConversionModule",
    "mscorlib",
    "netstandard",
    "System",
    "System.Core",
    "Assembly-CSharp",
    "UnityEngine.CoreModule",
    "UnityEngine.UI",
    "UnityEngine.UIModule",
    "UnityEngine.TextRenderingModule",
    "Unity.TextMeshPro",
    "UnityEngine.ScreenCaptureModule",
    "UnityEngine.JSONSerializeModule",
  ]),
  "FranHebrew.cs",
  "FirstLaunch.cs",
  "assets/AssetLabels.cs",
  ...(process.argv.includes("--probe") ? ["tests/MenuProbe.cs"] : []),
]);
const patched = join(build, "Assembly-CSharp.dll");
execFileSync(patch, [original, runtime, patched], { stdio: "inherit" });
const stagedLabels = join(stage, "Fran Bow_Data/FranLabels");
cpSync(join(build, "FranLabels"), stagedLabels, { recursive: true });
verifyLabels(stagedLabels);
for (const file of expected)
  if (hash(join(build, "FranLabels", file)) !== hash(join(stagedLabels, file)))
    throw Error("Copy mismatch: " + file);
for (const file of ["DavidLibre-OFL.txt"]) {
  copyFileSync(
    join("../../curse-of-monkey-island/he/hd/fonts", file),
    join(stage, "Fran Bow_Data", file)
  );
}
copyFileSync("build/FranHebrew.otf", join(stage, "Fran Bow_Data/FranHebrew.otf"));
copyFileSync("build/FranScenes.txt", join(stage, "Fran Bow_Data/FranScenes.txt"));
copyFileSync("build/Hebrew.txt", join(stage, "Fran Bow_Data/Hebrew.txt"));
copyFileSync(runtime, join(target, "FranHebrew.dll"));
copyFileSync(patched, join(target, "Assembly-CSharp.dll"));
console.log("Staged assembly", hash(patched));
