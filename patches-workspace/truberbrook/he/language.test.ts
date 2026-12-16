import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { artwork } from "./artwork.ts";
import { compile, EditorClass, managed, temp } from "./bridge.ts";

const root =
  process.argv[2] ?? execFileSync(process.execPath, ["probe.ts"], { encoding: "utf8" }).trim();
console.log(root);
execFileSync(process.execPath, ["hooks.ts", root], { stdio: "inherit" });
const dest = root + "/TruberHE.app/Contents/Resources/Data/Managed/";
writeFileSync(dest + "../TruberArt.bin", artwork());
const gameplay = process.argv.includes("--gameplay");
const suite = process.argv.includes("--subtitle-scale")
  ? "SubtitleScale"
  : process.argv.includes("--scenes")
    ? "Scenes"
    : process.argv.includes("--art")
      ? "Artwork"
      : gameplay
        ? "Gameplay"
        : "Language";
if (suite === "Artwork") {
  const folder = root + "/TruberHE.app/Contents/ArtFixtures/";
  mkdirSync(folder, { recursive: true });
  for (const n of [
    "tb_map_bg",
    "Tafel",
    "TheropodSchild2_Schild_Holz_AlbedoTransparency",
    "Ticket_V01_DefaultMaterial_AlbedoTransparency",
    "Trueberbrook-Ortsschild",
    "flyer_e",
    "patientenakte_e",
    "lore_millenium_engl",
    "station_lore",
    "einkaufszettel_e",
    "tresenschild_1",
    "tresenschild_2",
    ...Array.from({ length: 4 }, (_, i) => "newspaper_" + (i + 1) + "_engl"),
  ])
    copyFileSync("dist/art/" + n + ".png", folder + n + ".png");
}
const lib = dest + suite + "Test.dll";
compile(suite + ".test.cs", lib, [
  dest + "HebrewRuntime.dll",
  ...[
    "mscorlib",
    "System",
    "UnityEngine",
    "UnityEngine.CoreModule",
    "UnityEngine.UI",
    "UnityEngine.UIModule",
    "UnityEngine.ImageConversionModule",
    "UnityEngine.VideoModule",
    "UnityEngine.TextRenderingModule",
    "UnityEngine.ScreenCaptureModule",
    "TextMeshPro-2017.1-Runtime",
    "Assembly-CSharp",
  ].map((n) => managed + n + ".dll"),
]);
const file = dest + "Assembly-CSharp.dll";
const editor = new EditorClass(file, lib);
editor.Prefix("ConstrastSetup", "Update", suite + "Test", "Apply", true);
editor.Prefix("MainMenu", "Start", suite + "Test", "Start", true);
if (gameplay) editor.Prefix("AGGui", "Start", "GameplayTest", "Scene", true);
if (suite === "SubtitleScale") editor.Prefix("AGGui", "Start", "SubtitleScaleTest", "Scene", true);
if (suite === "Artwork") editor.Prefix("CutsceneControlls", "Start", "ArtworkTest", "Film", true);
editor.Write(temp + "/test.dll");
copyFileSync(temp + "/test.dll", file);
