import { cpSync } from "node:fs";
import { data, stage } from "./stage.ts";
export function installRuntime(app: string, probe = false) {
  const main = ["settingsMenu:Awake:TreeHebrew:Boot"];
  const src = ["TreeHebrew.cs"];
  if (probe) {
    main.push("settingsMenu:Awake:RenderProbe:Boot");
    src.push("tests/RenderProbe.cs", "tests/Gameplay.cs", "tests/Styles.cs");
  }
  stage(app, src, {
    "Assembly-CSharp": main,
    "Assembly-CSharp-firstpass": [
      "Subtitles:showByID:TreeHebrew:Show",
      ...(probe ? ["Subtitles:showByID:RenderProbe:LogCue"] : []),
      "Subtitles:OnGUI:TreeHebrew:Paint",
    ],
  });
  cpSync("out/TreeHE", app + data + "/StreamingAssets/TreeHE", { recursive: true });
}
