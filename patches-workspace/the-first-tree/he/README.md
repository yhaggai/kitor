# The First Tree — הָעֵץ הָרִאשׁוֹן

Steam 555150 macOS build 4680982. Node 26.15.0. Run `npm ci`, `npm run typecheck`, then `npm run build`. The inventory and logical Hebrew out/subtitles_he.xml require renderer integration. The build rejects missing entries. Keep Hebrew in logical order in the contribution CSV.

Source StreamingAssets/subtitles_en.xml SHA256 90894de515a98c4672664f8c8dd3be83996e1e6a5d91b122e371b01780ca9a1a. Assembly-CSharp-firstpass Subtitles strips newlines and delegates wrapping/drawing to SubtitleMessage. Inspect that path before deciding direction. Menu strings including NEW GAME occur in level0. No language slot changed.

## Voices and pronunciation dictionary

Readings inferred from English spelling pending audio review. Speaker keys come from XML styles.

- Joseph (joseph) — ג׳וזף / ג׳וֹזֶף, he/him. Rachel addresses him in 05_ending_06. Terse, sleepless opening, then vivid, flowing memories. Addresses Rachel in feminine singular, אֲהוּבָה שֶׁלִּי in 01_intro_04.
- Rachel (rachel) — רייצ׳ל / רֵייצֶ׳ל, she/her. Named in 01_intro_08. Quiet questions to Joseph in masculine singular, gentle persistence with pauses in 01_intro_07 and 09.
- Fox — שׁוּעָלָה, she/her, mother of גּוּרִים in 01_intro_06 and 01_light_01. Keep the unnamed man in 01_intro_03 implicit.

GPT-6 (Codex, effort unavailable) drafted 01_intro_01 through 01_item1_02 in XML order, directly pointed. Renderer checks are documented below.

GPT-6 (Codex, effort unavailable) drafted 01_item1_03 through 01_secret_01. Joseph shifts from pride to shame and withdrawal, then jokes about rent. Rachel shares a memory and reassures him. Dad / father — אַבָּא, he/him, never speaking directly here. Alaska — אלסקה / אַלַסְקָה (conventional, audio pending). Fourth grade becomes כִּתָּה ד׳. “Sourdough” is a regional taunt rendered loosely as ״אִישׁ יַעַר זָקֵן״, pending editorial review.

SubtitleMessage.updateAndDraw measures the whole message with GUIStyle.CalcHeight and draws GUI.Label with matching screen-relative width. No explicit bidi or incremental reveal in that method. Test 01_item1_03 for 50 and long wraps.

## Interface

Run `npm run inventory` against the installed macOS game. Unity 2017.4.11f1 format 17, levels 0–8, UI text script references 2145 and 2146. ui-source.json retains 354 original components by scene and path ID. ui.tsv uses one representative ID per identical English string. out/ui-catalog.json expands these back to separate IDs. GPT-6 (Codex, effort unavailable) drafted the initial 51 ui.tsv rows. Remaining nulls include credits, numeric counters, blank fields and level8 placeholders. Check dynamic dropdown options, skip labels and image assets separately. All serialized UI.Text style fields read as regular.

UnifySteamLanguage.Start maps Steam language to UnifyManager.language. LanguageModifier.Process writes a localized Unity UI.Text for ten non-English languages. settingsMenu.SetSubtitleFile is empty even though Pref_SubtitleDropdown is saved. SetSubtitleToggle loads XML based on UnifyManager.language. Plan a local Hebrew override with a return to the original Steam language. No preference or game file edited yet.

GPT-6 (Codex, effort unavailable) drafted 02_item1_01 through 02_secret_01. Teenage bravado gives way to regret in the truck. Keep Dad's quiet request ״תְּתַקֵּן אֶת זֶה״ verbatim when Joseph wonders who it was really meant for (02_item3_02 and 04). Rachel's interrupted reaction ends in an em dash. The lower 48 are described from Alaska as 48 states to the south.

- Anchorage — אנקורידג׳ / אַנְקוֹרִידְג׳ (02_item1_01, inferred, audio pending).
- Eagle River — איגל ריבר / אִיגְל רִיבֶר (02_item2_02, inferred, audio pending).
- bluegrass — בלוגראס / בְּלוּגְרָאס (02_item2_01 and 02_item3_01, music genre).

GPT-6 (Codex, effort unavailable) drafted and reviewed 03_item1_01 through 03_secret_01. Memories soften on the camping trip. Keep the shared silence of 03_item2_02, Rachel’s dry joke about the ghosts and Joseph’s abrupt switch to grief. Repeat לְעוֹלָם לֹא in 03_deadcub_01. Preserve the explicit death reveal until this scene. The lake memory retains the numeral 6.

- Seattle — סיאטל / סִיאַטְל (03_item1_03, inferred, audio pending).
- Tom Clancy — טום קלנסי / טוֹם קְלֶנְסִי (03_item2_01, inferred, audio pending).
- Coke — קולה / קוֹלָה (03_item2_02, colloquial short form).

GPT-6 (Codex, effort unavailable) drafted and reviewed 04_intro_01 through 06_whatisthis_01. Rachel speaks as a daughter in 04_item1–5, addresses Joseph in masculine singular and calls him אָהוּב שֶׁלִּי. Her mother and the visiting Rottweiler are both feminine. Her father is distinct from Joseph’s father. The teacher’s gender is unspecified, so 04_item4_01 refers to the teaching staff. The foster family becomes her parents. Echo עֲגוּרִים and לָעוּף from 01_item2_02. The surviving cub is explicitly a daughter only in 05_intro_01. Joseph returns to the fox and his father’s business, then Rachel takes up his first-step metaphor in 05_sunrise_03. The ending mirrors 01_intro_04 and 01_intro_08. The two quoted passages are translated from the supplied dialogue.

- The First Tree — העץ הראשון / הָעֵץ הָרִאשׁוֹן (masculine, 05_intro_01 and level6/17612).
- Alvaro Siza / Siza — אלוורו סיזה / אַלְוָרוּ סִיזָה (05_item1_01–02, spelling inferred, audio pending).
- Emerson — אמרסון / אֶמֶרְסוֹן (05_ending_04, inferred, audio pending).
- Best Boy — בסט בוי / בֶּסְט בּוֹי (05_item3_02, preserve the unfamiliar film credit).

GPT-6 (Codex, effort unavailable) drafted the next 25 UI rows (level0/1552 through level6/17500) after the native title-screen capture revealed a second UI script. Preserve spacing for controller images via explicit \s{5} and \s{6} escapes.

## Native renderer probe

Node 26.15.0, .NET SDK 9.0.100 and Mono.Cecil 0.11.6 from the local NuGet cache. After the XML build, node tests/probe.ts creates an isolated app under out with separate Unity company and bundle identity. Launch out/TreeLab.app/Contents/MacOS/TheFirstTree from this directory. It quits after capturing original.png and native.png inside the cloned Contents directory. Direct launch without Steam produced a Steam initialization exception, but reached the title screen. The log confirms the separate unity.Tree Lab HE.The First Tree data path. Native GUI.Label at 27 rendered 01_intro_01 in left-to-right order with misplaced combining marks (out/TreeLab.app/Contents/detail.png). PetitaBold 12 NEW GAME was inactive behind the start prompt. Test the visible PRESS ENTER TO START component separately. The probe forces the subtitle on this screen for inspection.

## Shaped renderer prototype

Run npm run probe to build the isolated renderer probe (tests/render.ts). Keep the test app separate from any playable copy. Launch the executable as above. tests/RenderProbe.cs triggers 01_intro_01, switches to English, then triggers 01_item1_03 in Hebrew on the title screen and quits. Run node tests/compare.ts to compare the captures. Steam was unavailable on direct launch. The two enabled/disabled subtitle components differ on the title screen. Rendering is scoped to the active scene and runs once per frame through the enabled Subtitles.OnGUI. The test switch calls the same Select method as the button. See the later gameplay and release checks.

render.ts uses Heebo Regular from the pinned font package, Skia shaping and explicit RTL embedding per line, preserving the logical source and attached niqqud. The manifest indexes artwork by UI text and cue ID. TreeHebrew.cs consumes those textures, not the XML, and retains the original subtitle language when disabled. GPT-6 (Codex, effort unavailable) added SKIP and the Hebrew selector. Prototype UI scale 112%, with a lower baseline than Petita Medium in evidence/title-comparison.png. See the final alignment and glyph audit below. The subtitle sample includes digits and both original speaker colors. The final style comparison is documented below. The switch currently assumes English Steam UI. Screenshot noise at the upper edge appeared in the original native capture as well.

## Gameplay and restart checks

The isolated test executable accepts -saveEnglish, -checkEnglish and -gameplay after npm run probe. Run them separately in that order. In evidence/selection.log the English selection persisted across the first restart and Hebrew persisted across the next. This exercised the actual Select method via the test driver, not a mouse click. The English game initially had subtitles disabled. Enable them in Options. The gameplay probe sets subtitleToggle through the game's own handler, loads Level1 directly, requests 1280×720 and advances the fox rigidbody for 16 seconds. The game itself invoked the dialogue. evidence/gameplay-rachel.png and evidence/gameplay-joseph.png show the two speaker colors and translated controls. Tutorial contrast is low against the sun. The launch still reports a Steam initialization exception outside Steam. This does not verify achievement or Steam interactions.

The updated title comparison uses identical frame crops after raising the Hebrew image by 0.25 em. Original Petita Medium 16 and Heebo Regular at 112% now have comparable baselines. GPT-6 (Codex, effort unavailable) translated level0/1701, level7/10387, level7/10447 and the five additional quality settings in dynamic.tsv. Credits retain Latin personal and company names. Untranslated text in levels 0–7 is limited in this scene inventory to names, music titles, credits identifiers, symbols, counters and blanks. Level8 is Assets/Scenes/TestLevel.unity and includes developer placeholders. Animated or dynamically assigned strings need separate testing.

## Release verification

Use npm ci, npm run typecheck and npm run release. release.ts builds a clean clone without probes, then packages two binary deltas, a renderer DLL, 183 textures, a manifest, the Hebrew XML, font license and a Node installer. See PLAY.md. The tested archive SHA-256 is 6c3dceb1e1500ef7f4fc218008c6ec33de32a1e760cfd14d59fbd5fbde66e506. Two consecutive builds matched. The extracted installer reconstructed the same game data as the clean clone. Original assembly hashes remained unchanged. No Steam files are replaced. The separate playable copy shares the game's original settings and saves.

The main menu and title prompt were observed in Hebrew. In the windowed test F8 switched to the English prompt with a visible עִבְרִית selector, then restored Hebrew. Use F8, since desktop automation clicks did not change the selection. The release targets Steam set to English. The original title artwork, audio, proper-name credits, key legends and player-entered text are unchanged. The ending and credits were not played through. No claim of Hebrew input support or Steam integration outside Steam.

## Glyph review

GPT-6 (Codex, effort unavailable) checked the six sheets in evidence/glyphs, removed the stray dagesh in לְהִתְמַחוּת in 05_item1_01 and checked the regenerated sheets. 325 cells include all 27 base forms and every authored pointed cluster. Bounds in pixels at 60 px use y=59 as baseline and y=24 as body guide. Lamed rises to 14, yod ends at 43, final kaf, nun, pe, tsadi and qof reach 70. Final mem remains on the baseline. No unintended shifts, missing marks or cell clipping observed. All 183 textures passed the edge and non-empty checks. Both XML styles have italic=0 and all 354 scene labels use style 0. Embedded font assets distinguish three styles despite the uniform style field. See below.

## Final style pass

The shipped fonts are PetitaMedium (151), PetitaBold (150), PetitaLight (510) and ACaslonPro-Italic (1284). Regular Heebo is also used for light tutorial text for legibility. PetitaBold maps to Heebo 700. Credit headings use Heebo 400 slanted by a 0.18 shear. No bold italic source was found. Top-aligned labels use 112% of the nominal size and a 0.25 em lift, or 0.45 em for Caslon credits. Center and bottom offsets are handled separately. Run the isolated probe with -styles and then node tests/style-comparison.ts. The saved earlier Hebrew specimen is evidence/previous-unity.png. The three rows in evidence/style-comparison.png use the game’s loaded fonts and actual Hebrew images on a comparison panel inside Unity. The probe loaded the epilogue to access its italic face. This is a typography test, not a complete playthrough of the ending.

GPT-6 (Codex, effort unavailable) reviewed 325 cells per face including all combinations of niqqud in the masters, using tests/glyphs.ts and tests/overview.ts. The full labeled sheets and pixel bounds are in evidence/glyphs, evidence/glyphs-bold and evidence/glyphs-italic. No additional collisions, clipping or displaced letter bodies were found in the revised faces. All 183 rebuilt PNGs retained transparent margins. The archive installed into out/styled, and a recursive comparison of its Data folder with the clean release had no differences. The game title artwork remains in English.

## Windows Steam release

Steam app 555150, public build 4680982, Windows x86 depot 555151,
manifest 5882451234253317500. The download contains 196 files totaling
2,396,903,211 bytes. Use the same macOS build tools as above. Set
`KITOR_FIRST_TREE_WINDOWS_ROOT` to the absolute folder containing
`TheFirstTree.exe` for the following commands.

```sh
npm run typecheck
npm run render
node release.ts
node tests/windows.ts
```

The Windows inventory verifies all nine scenes against the canonical UI
inventory by scene, text, font, size, style and sibling scripts. Object IDs
differ between platforms. The TSV uses the canonical keys, while the plugin
matches English labels at runtime. The build compiles against the Windows
Unity assemblies and generates Windows-specific binary deltas.

The standalone archive is `out/TheFirstTree-he-windows.zip`. See
[Windows instructions](WINDOWS.md). The test extracts the archive, applies it
to a separate copy, compares all files and checks the original depot.
Run `cargo test --lib game_detection::tests::first_tree` from kitor/src-tauri
with the same variable set to exercise Kitor detection on the actual depot.
Unset the variable before building or probing the Mac app. Windows gameplay
and Steam features still need native testing.

## Contributions and Kitor packages

Edit only column 4 (hebrew) of [the contribution CSV](the-first-tree-contributions.csv).
The 182 rows cover 96 subtitles, 79 scene labels and seven dynamic labels.
The English language switch stays in English. Preserve IDs, context, source text,
niqqud, numbers, URLs, literal \n, \s{5}, \s{6}, and {version} where present.
The TSVs preserve historical drafts and label keys. The CSV supplies Hebrew to
the XML, menu and texture builders and the glyph audit.

With the Mac Steam app installed and Windows depot downloaded, run the following
from this directory on macOS. Keep the Windows variable unset for the first build.

```sh
npm ci
npm run typecheck
npm run release
KITOR_FIRST_TREE_WINDOWS_ROOT="/path/to/depot_555151" npm run release
node package.ts
cd ../../..
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches patches-workspace/the-first-tree/he/patch.json
```

The Kitor package modifies two managed assemblies from each supported platform
through native reconstruction recipes and creates 187 files. No original game
executable or full original assembly is included. For a new release bump the
version and revision and refresh the registry checksum and byte count.
