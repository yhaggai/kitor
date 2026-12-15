# Nelly Cootalot — The Fowl Fleet

Steam 317320, Windows build 20382796. Hebrew replaces the English slot. The original voice track remains in English.

## Contributing subtitles

Edit only the hebrew column in [translation-catalog.csv](translation-catalog.csv). Preserve niqqud, speaker prefixes, markup, numbers and puzzle tokens. Use logical reading order. The 6,964 editable rows include 6,040 game text entries, 864 commentary cues, 52 static labels and eight artwork captions. Numeric keys refer to Dialogues4 rows. Commentary keys combine the Unity asset ID with the original ASS line number. Nine fixed values and 21 empty cues stay outside the editor. Timing is preserved. IDs, English and context are read-only.

Kitor reads the CSV from the default branch. Deploy the contribution Worker with this catalog after merge. Accepted changes take effect in the next rebuilt package.

GPT-6 (Codex, effort unavailable) drafted the IDs in he-intro, he-menu and he-tutorial directly with niqqud. ID 7073 assumes use of the English slot. Keep English voiceover distinct at 7080. No automatic pointing.

## Pronunciation and voices

All readings inferred from spelling or translated epithets, pending audio review.

|English and alias|Hebrew|Evidence and direction|
|---|---|---|
|Nelly Cootalot, Nelly|נֶלִי קוּטָלוֹט|She, feminine singular (30, 34, 7040). Breezy self-assurance in 1–3, deadpan echo in 13, then short urgent interruptions in 24–28.|
|Bloodbeard|זְקַן־דָּם|He, masculine singular (26–28, 7045). Addresses Nelly in feminine singular. Seafaring storyteller, ominous prophecy in 11–12, casual excuse in 22.|
|Baron Widebeard, the Baron|הַבָּרוֹן רְחַב־זָקָן|He (4–11). Preserve the family reveal until 26.|
|Sebastian|סֶבַּסְטְיָן|He (7010–11). Dry guide who pivots to mourning in 553–574. See early.md and late.md.|
|Port Rubicund|נְמַל רוּבִּיקוּנְד|16, 7029. Match the mail tag.|
|Sweet Mary|מֶרִי הַמְּתוּקָה|20, ship.|
|New England|נְיוּ אִינְגְלַנְד|22|
|Spoonbeaks|כַּפָּנִים|2, 4|
|Treasure of the Seventh Sea|אוֹצַר הַיָּם הַשְּׁבִיעִי|8, 18|


## Translation notes

GPT-6 Codex, reasoning effort unavailable, also drafted he-objects, he-controls, he-puzzles, UI labels and commentary-c directly with niqqud. See early.md, middle.md and late.md for the other passes. The parent pass aligned the magazine title, shuttle, helmet, drink labels and prophecy, including 2556, 4250, 4255, 4874 and 6061. names.json indexes the main names. Readings are provisional pending a listening pass.

ABK (Alasdair, אַלַסְדֶר, he) explains his design decisions with self-deprecating humour. RS (Rachel, רֵיְצֶ׳ל, she) counters with pointed questions and affectionate teasing. See 526.25–55 and 534.25–58. Other names include Tom Baker טוֹם בֵּיְקֶר, Nikolas Sideris נִיקוֹלַס סִידֶרִיס and Toby Longworth טוֹבִּי לוֹנְגְווֹרְת׳. In 529.25 and 529.28, Hebrew spells out “3D”. ID 7124 contains numbers only. ID 7131 keeps nine vertical cells with outer padding for Aye-Ching. Preserve the docking board rows, timing fields, choice codes, LXIV and the password.

## Build and rollback

Install Bun and the .NET 9 SDK. From this directory run:

    bun install --frozen-lockfile
    bun build.ts GAME NEW_STAGE DOTNET CSC_DLL
    bun package.ts GAME NEW_STAGE

Use absolute paths to an original game, a fresh directory outside it, dotnet.exe and the SDK Roslyn/bincore/csc.dll. Set NELLY_LZ4 to the absolute path of dll/msys-lz4-1.dll from the [official LZ4 1.9.4 Windows archive](https://github.com/lz4/lz4/releases/download/v1.9.4/lz4_win64_v1_9_4.zip). compact.ts checks its SHA-256 before loading it. These are build dependencies only. Keep extracted game data and staged copies private. Copies share save files and settings.

The TypeScript build reads the CSV for text, font shaping, labels and timed subtitles. It compiles the Unity C# renderer and applies the pinned Kitor assembly reconstruction recipes. Those recipes redirect Text.OnPopulateMesh, preferred width and height, and CommentaryController.DisplayText. Replacing the game build or changing the renderer interface requires new recipes.

## Rendering

Unity 2022.3.62f2 uses UnityEngine.UI.Text. The menu and spoken subtitle code assign strings directly. No Hebrew, Arabic or direction switch was found in the shipped languages or UI mesh path. The EN slot contains logical Hebrew. HarfBuzz and Noto Sans Hebrew precompose each authored cluster for the twelve game fonts. The renderer measures the same clusters for preferred size and mesh generation, obtains wrap points from Unity and changes direction by line. It handles the observed Latin runs, rich text and numbers without implementing the full Unicode bidi algorithm. The prototype showed truncated labels until preferred sizing used the same clusters. The corrected prototype showed complete pointed menu entries.

The commentary hook selects a translated ASS file by the original asset name only for EN. It preserves original resources on other slots. English audio remains intact. Literal UI and credit strings use static rows plus main-table labels. Original contributor names, external achievements, graphic artwork and speech are outside the editable dialogue table.
## QA record for build 20382796

The main inventory contains 6,049 English entries. Source extraction also found 885 ASS cues across 43 files, of which 864 have text and 21 are intentionally empty. All IDs are covered. Restoring EN cells reproduces the exact original table bytes. Six Bun tests and eight visual ordering cases passed. The two file-level glyph and font checks cover the current masters. The staged assemblies have two measurement calls, one mesh render call and one language-aware commentary call.

The offline comparison preview.jpg uses the original font data and built Hebrew at 32 px on shared baselines, without size compensation. Noto Sans Hebrew uses weights 550 and 700, matching the heavier display faces. Hebrew slants in 10498, 10503 and 10504 are mechanical prototypes. Native Hebrew italic and bold italic remain pending. OpenDyslexic keeps its original Latin and uses the same Hebrew as the regular prototype, with no dyslexia-specific claim.

Reviewed 379 glyph cells for each of the twelve fonts. The audit directory contains 42 px sheets and baseline-relative bounds. The raised yod, taller lamed and below-baseline strokes of qof and final forms are intentional. No missing cluster, isolated point, clipped outline or systematic shift appeared in the inspected offline grids. Small on-screen marks still need checks at game resolution.

## In-game verification on 2026-12-16

Steam launched the retail game successfully. To test the isolated copy without Steam redirecting to the retail executable, the local test folder contains steam_appid.txt with 317320. The staged game ran windowed at 1440 × 810. The main menu, one- and two-line intro narration, mailroom bubbles, tutorial overlay, two- and three-choice lists, selected replies and follow-up dialogue showed pointed right-to-left text. The options retained their original left alignment. The title artwork and painted M.S. Undeliverable sign retain English.

A separate QA copy ran TestCatalog.cs inside Unity. bun test_catalog.ts takes the QA directory, dotnet executable and compiler path and instruments only that copy. On first Hebrew render it runs all 6,049 main rows, 864 nonblank commentary cues, 52 static labels and eight artwork captions through the production renderer and Unity TextGenerator on a 600-unit-wide test label with Vinque at 28. The result in audit/unity-report.txt includes 891 multiline outputs. No unconverted Hebrew, missing characters or empty meshes were detected. This checks font and layout generation, not each original scene’s text box, timing or clipping. It does not establish a complete playthrough or audio verification.
Also checked timed Hebrew developer commentary, hotspot labels, the alternate font and switching to German and back via the English slot. After rebuilding, Continue resumed the mailroom and the shortened pause heading הַפְסָקָה (7068) fit inside the parchment border.

## Windows beta package

The compact UnityFS writer preserves untouched compressed blocks and inserts updated objects at the end of their serialized files. A clean install reconstructs three files and creates 46. See provenance.json for the pinned build and rollback details. The isolated compact build reached the Hebrew menu and resumed the mailroom. The original playtest also covered the inventory tutorial, parcel tape and both shipping tags. Full playthrough and macOS support remain unverified.

The TypeScript build passed the same Unity catalog check. The mailroom puzzle was completed through the bent opener interaction. The following ship cutscene and the first Port Rubicund conversation displayed pointed Hebrew. The inventory names for the regular and bent letter opener were then aligned with Nelly’s dialogue (6000, 6082 and 6104).

## Puzzle graphics

The logbook and board use different rendering paths. The atlas builders draw the CSV labels into the English artwork slots for the fixed and movable docking signs, race odds, pier, gallery, noticeboard, switch, barrel labels, map and scent wheel. Seven resource streams are patched. Two builds produced identical bundle bytes. The Unity catalog probe checks each string in isolation. Visual verification of later scenes is still pending.
