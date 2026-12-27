import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { verifyMaterials } from "./materials.ts";

const managed = resolve(process.argv[2], "Managed"),
  stage = resolve(process.argv[3], "Managed");
const sdk = execFileSync("dotnet", ["--list-sdks"], { encoding: "utf8" }).match(
  /^(9\.\S+) \[(.+)\]$/m
);
assert(sdk);
const root = import.meta.dirname;
const dll = join(stage, "FirewatchHebrew.dll");
const opts = { cwd: root, stdio: "inherit" } as const;
execFileSync(process.execPath, ["lettering.ts", stage], opts);
verifyMaterials(process.argv[2], stage);
execFileSync(
  "dotnet",
  [
    join(sdk[2], sdk[1], "Roslyn/bincore/csc.dll"),
    "-nologo",
    "-nostdlib+",
    "-target:library",
    "-deterministic+",
    "-optimize+",
    "-out:" + dll,
    ...[
      "mscorlib",
      "System",
      "System.Core",
      "UnityEngine",
      "UnityEngine.CoreModule",
      "UnityEngine.UI",
      "UnityEngine.UIModule",
      "UnityEngine.TextRenderingModule",
      "Assembly-CSharp",
      "UnityEngine.ImageConversionModule",
    ].map((s) => "-r:" + join(managed, s + ".dll")),
    ...readdirSync(stage)
      .filter((s) => s.endsWith(".png") && !s.endsWith("-preview.png"))
      .sort()
      .map((s) => "-resource:" + join(stage, s) + "," + s.slice(0, -4)),
    "Artwork.cs",
    "SpriteArt.cs",
    "Subtitles.cs",
    ...(process.argv[4] === "--subtitle-test"
      ? ["-define:FIREWATCH_CAPTION_TEST", "SubtitleTests.cs"]
      : []),
    ...(process.argv[4] === "--test" ? ["-define:FIREWATCH_ART_TEST", "ArtworkTests.cs"] : []),
  ],
  opts
);
execFileSync(
  "dotnet",
  [
    "run",
    "--project",
    "adapter",
    "--artifacts-path",
    join(stage, "obj"),
    "--",
    managed,
    join(stage, "Assembly-CSharp.dll"),
    dll,
  ],
  opts
);
