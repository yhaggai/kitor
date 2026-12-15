# Open Roads Hebrew preview

## Windows dialogue beta

Edit only the Hebrew column in [translation-catalog.csv](translation-catalog.csv).
Use [the dialogue build and review instructions](DIALOGUE.md) for this beta.
The original prototype commands below build the smaller he.json preview.

Targets Steam Windows depot 1497361, manifest 1282042189242100293.
This prototype uses the English slot. It covers 27 menu and navigation
entries, 5 names and 28 lines from Helen’s house. The exact opening
sequence and branches still need checking on Windows.

## Build on Windows

Use Node 26.15 and the .NET 9 SDK. From this folder in PowerShell, set
`$game` to the pristine folder containing OpenRoads.exe.

```powershell
$game = 'C:\Program Files (x86)\Steam\steamapps\common\Open Roads'
npm ci
npm run typecheck
dotnet build Stage.csproj
node stage.ts "$game"
node inspect.ts "$game"
```

Stop on any error. A successful build reports 60 entries and 161 glyphs.
The scripts read the original game and write into preview. They never
install into Steam. Only use the overlay on a **fresh disposable copy**.

```powershell
$copy = Join-Path $PWD 'preview\windows-test'
if (Test-Path $copy) { throw 'Choose a new empty destination' }
Copy-Item -LiteralPath $game -Destination $copy -Recurse
Copy-Item '.\preview\overlay\OpenRoads_Data\*' "$copy\OpenRoads_Data" -Recurse -Force
Start-Process "$copy\OpenRoads.exe" -WorkingDirectory $copy -ArgumentList '-screen-fullscreen 0'
```

Keep Steam running. Check that the executable runs from the copy. Saves
and Steam Cloud may still be shared. Use a clean test profile and avoid
overwriting progress. Discard the test copy to revert. Do not upload game
files, rebuilt assemblies, saves or the resources archive.

## Renderer check

For optional captures, use `node stage.ts "$game" --test` instead of the
normal stage command before copying the overlay. The probe logs active TMP
labels, saves frame PNGs next to the executable and quits after 100 sampling
intervals. Start the game manually. Rebuild without the flag for normal play.

Check Player.log under
`%USERPROFILE%\AppData\LocalLow\OpenRoadsTeam\Open Roads` for the registration
count and missing glyphs. Check New Game, Continue, Options, Credits and
Quit. Enter Helen’s house and check speaker names, spoken line order,
pointing, punctuation, line wrapping, italic spans and progressive reveal.
Compare against preview/report.json. The offline sheet is preview/coverage.png.

## Implementation and limitations

he.json keeps authored niqqud in logical order by I2 table and term ID.
catalog.ts extracts English from the original resources.assets.
build.ts rewrites selected English fields and builds a renamed subset of
Noto Sans Hebrew with shaped clusters in private-use slots. FontHook.cs
registers this as a TMP fallback. The built-in Hebrew atlas only has the
27 letter forms. Display order is experimental for short Hebrew lines.
Automatic wrapping, mixed scripts and reveal order are unverified.
The original font-only run logged 44 glyphs under Wine but Steam startup
stalled. The translated overlay has only been checked offline.

Drafted by OpenAI Codex for all IDs in he.json. Tess (טֶס) speaks casually
to her mother Opal (אוֹפַּל). Both use feminine address. The packing exchange
HHT2V through YkrZZ contrasts Opal’s reminders with Tess’s short answers.
Name readings including August (אוֹגוּסְט), Francine (פְרַנְסִין) and
Helen (הֶלֶן) are provisional pending audio review.
