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

Close the game. In `Fran Bow_Data/Managed`, keep the original `Assembly-CSharp.dll.pre-hebrew` across reinstalls and updates. Run this PowerShell check before copying any patch files:

```powershell
$original = "3d2ad82f899118cf36f5c8f8e0244d34e495709c7d1ed3c8bcabb08096656cef"
$dll = "Assembly-CSharp.dll"
$backup = "$dll.pre-hebrew"
if (Test-Path -LiteralPath $backup) {
    if ((Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash -ne $original) {
        throw "Backup does not match build 11189293. Stop and recover the original DLL."
    }
} else {
    if ((Get-FileHash -LiteralPath $dll -Algorithm SHA256).Hash -ne $original) {
        throw "Installed DLL is not the original. Stop and recover the original DLL."
    }
    [System.IO.File]::Copy((Resolve-Path $dll).Path, (Join-Path $PWD $backup), $false)
}
```

If the check fails, stop. For updates, restore the verified original first and check that Steam still reports build 11189293. Copy the staged FranLabels folder, DavidLibre-OFL.txt, FranHebrew.otf, Hebrew.txt, FranScenes.txt and Managed/FranHebrew.dll into the corresponding locations under Fran Bow_Data. Replace Managed/Assembly-CSharp.dll last.

To restore, switch to English in the game, exit and verify the backup hash against the value above and restore the original DLL from the matching build before deleting any patch files. Remove only the added patch files. Keep saves and original assets intact. Recheck compatibility after Steam updates.
