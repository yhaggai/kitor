# Fran Bow in Hebrew

This patch targets Steam 362680, Windows Unity build 11189293. The legacy GameMaker edition uses different files.

Keep full niqqud in translation-catalog.csv, scenes.json and assets/labels.json. Edit display-words.json and assets/display.json for on-screen spellings and selective pronunciation marks. Keep each speech ID separate even where the English repeats. The coverage report distinguishes translations from punctuation, empty entries, developer markers, animation keys and literal puzzle codes.

## Build and check

Use Node 24.22.3 on Windows with .NET SDK 9.0.320, .NET Framework 4 and Mono.Cecil 0.11.6 in the user NuGet cache. Keep the David Libre font and license in the adjacent Curse of Monkey Island patch. Start with two separate copies of the original Unity installation. Run from this directory.

```powershell
npm ci
node stage.mts "C:/Games/FranClean" "C:/Games/FranStage" "C:/Program Files/dotnet"
npm test
npm run typecheck
```

Staging checks the original assembly and resource hashes and regenerates coverage.json. Run the staged executable and select Hebrew from the language picker. Reserve --probe for a separate test copy. Never install a probe build.

## Install and restore

With the game closed, back up Fran Bow_Data/Managed/Assembly-CSharp.dll as Assembly-CSharp.dll.pre-hebrew. Copy the staged FranLabels folder, DavidLibre-OFL.txt, FranHebrew.otf, Hebrew.txt, FranScenes.txt and Managed/FranHebrew.dll into the corresponding locations under Fran Bow_Data. Replace Managed/Assembly-CSharp.dll last.

To restore, switch to English in the game, exit and restore the original DLL from the matching build. Remove only the added patch files. Keep saves and original assets intact. Recheck compatibility after Steam updates.
