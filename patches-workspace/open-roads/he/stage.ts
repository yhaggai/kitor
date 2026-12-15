import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const managed = join(process.argv[2], "OpenRoads_Data", "Managed");
const tmp = "Unity.TextMeshPro";
const original = join(managed, tmp + ".dll");
if (
  createHash("sha256").update(readFileSync(original)).digest("hex") !==
  "5302437ea6a4e5a5af1898a8c4fc6c622ac151becd546c5d715e54eabacec886"
)
  throw Error("Unknown TextMesh Pro build");
const data = "preview/overlay/OpenRoads_Data";
const out = join(data, "Managed");
mkdirSync(out, { recursive: true });
const sdk = execFileSync("dotnet", ["--list-sdks"], { encoding: "utf8" }).match(
  /^9\.[^ ]+ \[(.+)\]/m
);
if (!sdk) throw Error("Install .NET 9 SDK");
const compiler = join(sdk[1], sdk[0].split(" ")[0], "Roslyn/bincore/csc.dll");
const helper = join(out, "OpenRoadsHebrew.dll");
const refs = [
  "mscorlib",
  "System.Core",
  "UnityEngine.ScreenCaptureModule",
  "netstandard",
  "UnityEngine.CoreModule",
  "UnityEngine.TextRenderingModule",
  "UnityEngine.TextCoreFontEngineModule",
  "UnityEngine.TextCoreTextEngineModule",
  "UnityEngine.UI",
  "UnityEngine.UIModule",
  tmp,
];
function dotnet(...args: string[]) {
  execFileSync("dotnet", args, { stdio: "inherit" });
}
dotnet(
  compiler,
  "-noconfig",
  "-nostdlib",
  "-deterministic",
  "-target:library",
  "-out:" + helper,
  ...refs.map((name) => "-r:" + join(managed, name + ".dll")),
  "FontHook.cs",
  ...(process.argv.includes("--test") ? ["-define:RENDER_TEST", "RenderingTests.cs"] : [])
);
dotnet("bin/Debug/net9.0/Stage.dll", original, helper, join(out, tmp + ".dll"));
execFileSync(process.execPath, ["catalog.ts", process.argv[2]], { stdio: "inherit" });
execFileSync(process.execPath, ["build.ts", process.argv[2]], { stdio: "inherit" });
