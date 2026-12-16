import { copyFileSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compile, EditorClass, game, managed, temp } from "./bridge.ts";
import { visual } from "./extend.ts";
import { withoutNiqqud } from "./glyph.ts";
import { dialogue } from "./layout.ts";

const root = realpathSync(process.argv[2] ?? ".");
if (!/^\/private\/tmp\/TruberHE-[\w-]+$/.test(root)) throw Error("Expected isolated probe");
const dest = realpathSync(root + "/TruberHE.app/Contents/Resources/Data");
if (!dest.startsWith(root + "/") || realpathSync(dest + "/Managed") !== dest + "/Managed")
  throw Error("Invalid destination");
const lib = temp + "/HebrewRuntime.dll";
compile(
  "HebrewRuntime.cs",
  lib,
  [
    "mscorlib",
    "System",
    "UnityEngine",
    "UnityEngine.CoreModule",
    "UnityEngine.UI",
    "UnityEngine.UIModule",
    "UnityEngine.IMGUIModule",
    "UnityEngine.VideoModule",
    "UnityEngine.ImageConversionModule",
    "TextMeshPro-2017.1-Runtime",
    "UnityEngine.TextRenderingModule",
    "Assembly-CSharp",
  ].map((n) => managed + n + ".dll")
);
const editor = new EditorClass(game, lib);
const runtime = "HebrewRuntime";
const pause = "PauseMenuScript";
const edits = [
  ["LocaText", "OnEnable", "ldfld System.String LocaText::englishText", "Label", 2],
  [
    "LocalisationObject",
    "OnUse",
    "ldfld System.String LocalisationObject::english_text",
    "Speech",
    2,
  ],
  [
    "LocalisationObject",
    "GetPreviewText",
    "ldfld System.String LocalisationObject::english_preview_text",
    "Choice",
    1,
  ],
  [
    "SaveSlotButton",
    "GetChapterLoca",
    "ldfld System.String LocalisationObject::english_text",
    "Speech",
    1,
  ],
  [
    "SaveSlotButton",
    "GetEmptyString",
    "ldfld System.String SaveSlotButton::emptyString_en",
    "Empty",
    1,
  ],
  [pause, "DisplayLanguageOptions", "IL_006a: ldc.i4.0", "Current", 1],
] as const;
for (const [type, name, match, func, count] of edits) {
  const indices = editor.Instructions(type, name).flatMap((s, i) => (s.endsWith(match) ? [i] : []));
  if (indices.length !== count) throw Error(type + "." + name);
  for (const i of indices) editor.Replace(type, name, i, runtime, func);
}
const prefixes = [
  ["DisplayLanguageOptions", "Prepare"],
  ["SetTextLanguage", "Select"],
  ["SetLanguageOptions", "Save"],
] as const;
for (const [method, func] of prefixes) editor.Prefix(pause, method, runtime, func, func !== "Save");
editor.Prefix("AGGui", "Start", runtime, "Attach", true);
editor.Prefix("MainMenu", "Start", runtime, "ArtScan", false);
editor.Prefix("ConstrastSetup", "OnEnable", runtime, "ArtScan", false);
editor.Prefix("LocaLoreObject", "OnEnable", runtime, "Lore", true);
editor.Prefix("CutsceneControlls", "Start", runtime, "Intro", true);
editor.Prefix("SaveSlotButton", "OnEnable", runtime, "Slot", true);
const output = temp + "/Assembly-CSharp.dll";
editor.Write(output);
const check = new EditorClass(output, lib);
for (const [type, name, , func, count] of edits) {
  if (
    check.Instructions(type, name).filter((s) => s.includes(runtime + "::" + func + "(")).length !==
    count
  )
    throw Error(func);
}
for (const [method, func] of prefixes)
  if (!check.Instructions(pause, method).some((s) => s.includes(runtime + "::" + func + "(")))
    throw Error(func);
const rows: { name: string; he: string | null; choice: string | null }[] = JSON.parse(
  readFileSync("dialogue-by-id.json", "utf8")
);
const ui: Record<string, string> = JSON.parse(readFileSync("ui.json", "utf8"));
const table = new Map<string, string>([["e", "---רֵיק---"]]);
for (const [key, val] of Object.entries(ui)) table.set("u" + key, val);
for (const { name, he, choice } of rows) {
  if (he !== null) table.set("s" + name, he);
  if (choice !== null) table.set("c" + name, choice);
}
function field(text: string) {
  const b = Buffer.from(text);
  const size = [];
  let n = b.length;
  while (n >= 128) {
    size.push((n & 127) | 128);
    n >>>= 7;
  }
  return Buffer.concat([Buffer.from([...size, n]), b]);
}
const pointed = [...table];
for (const [key, value] of pointed) {
  table.set("plain:" + key, withoutNiqqud(value));
}
const header = Buffer.alloc(4);
header.writeInt32LE(table.size);
const payload = Buffer.concat([
  header,
  ...Array.from(table, ([key, value]) => [
    field(key),
    field(key.replace(/^plain:/, "").startsWith("s") ? dialogue(value) : visual(value)),
  ]).flat(),
]);
writeFileSync(resolve(dest, "TruberHE.bin"), payload);
copyFileSync(lib, dest + "/Managed/HebrewRuntime.dll");
copyFileSync(output, dest + "/Managed/Assembly-CSharp.dll");
console.log("Verified hooks", table.size, "strings", payload.length, "bytes");
