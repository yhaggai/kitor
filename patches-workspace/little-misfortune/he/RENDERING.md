# Little Misfortune Hebrew rendering

## Inspected build

Steam app 714120, macOS build 4197939, depot 714123, manifest 5294680053252111094. The player is x86_64 and the serialized assets identify Unity 2018.3.5f1. Inspection used the installed files as read-only sources.

| File under `Contents/Resources/Data` | SHA-256 |
| --- | --- |
| `Managed/Assembly-CSharp.dll` | `e5385546edd5527cfff2cc7acb54e1fc6f914469bca723f832193e9fbb0fa4eb` |
| `Managed/Unity.TextMeshPro.dll` | `a4b6df0bf0760cb641c8f2dffc71e4eb3a85d8d0c81f321de41a37992b8f429f` |
| `resources.assets` | `0c5d792f1ba146d4eae7d1224455ef28885cb11dea4aeb12cc2fb371d15f6402` |

## Text and font paths

- `AC.RuntimeLanguages.ImportRuntimeTranslation` accepts a Unity `TextAsset`, reserves column zero for stable IDs and sets the language's RTL flag. The shipped resources expose English, French, German, Spanish, Brazilian Portuguese, Russian, Chinese and Japanese language strings. Hebrew and Arabic slots have yet to be identified. The import API gives a path to a separate Hebrew slot, pending a check of how the language menu enumerates its options.
- `AC.MenuLabel.UpdateLabelText` reads `AC.Speech.displayText` for speech labels. `AC.MenuLabel.PreDisplay` expands tokens and assigns the label to Unity UI Text. The game's `FixText.Update` copies Unity UI Text into a child TextMeshProUGUI. Other labels use direct TMP assignments, including `AC_TranslateText`. Scene bindings still need to be checked for the two prototype controls.
- `resources.assets` names Helvetica LT 67 Medium Condensed SDF, Liberation Sans SDF, OpenSansFixed-Cyrillic and NewJapaneseFont assets. Serialized TMP submeshes associate the Helvetica material with other atlases. Start with Helvetica as the visual reference and confirm the active atlas on each control. The shipped TMP assembly lacks `TMP_FontAsset.CreateFontAsset` and `TryAddCharacters`. Prototype with a static SDF fallback asset compatible with this build's TMP schema.

## Direction and reveal

The game assembly contains no reference to the TMP `isRightToLeftText` setter. TMP's RTL branch moves the glyph pen right to left. Adventure Creator's separate RTL flag makes `AC.Speech.GetTextPortion` reveal a suffix by UTF-16 index. That path can split a base letter from its niqqud when given ordinary Unicode text. Neither observation establishes correct mixed-direction layout or cluster placement.

Keep the source fixture in logical order. First render the menu label and full subtitle with scrolling disabled and a Hebrew fallback atlas. Compare the two direction settings on mixed text and check wrapping before deciding how to connect the renderer to the language flag. Then enable scrolling and verify reveal from the right in whole Hebrew clusters. If the native reveal splits clusters, adapt reveal at the renderer boundary and keep the editable Hebrew unchanged.

## Staged macOS probe

The staged build appends **Hebrew** to the runtime languages and extends the options slider to reach it. Unity registered Hebrew at index 8 and logged selection of that index. The slider now also passes through the previously skipped index 7. Hebrew selection is session-only so the original game will never load a preference for an index its slider cannot select.

The probe checks active TextMesh Pro menu labels and maps New Game, Continue, Options, Language, Hebrew and Subtitles to pointed Hebrew. It also maps the line “Misfortune! Watch your language!” to a diagnostic subtitle. The staged app accepts `-kitorHebrew` to select Hebrew on startup for menu testing. All other text falls back to English, and the audio bundle loader uses the English index. The atlas uses Assistant Regular from the Disco Elysium workspace, under its included OFL license. The Node builder orders the two probe strings and bakes their pointed grapheme clusters alongside all 27 Hebrew letter forms. It emits glyph bounds in `glyphs.tsv`, code point mappings in `coverage.json` and the raster mask in `glyph-mask.png`. The managed hook loads the resulting SDF through the shipped TMP font API.

This pass verifies launch and language selection in Unity's log. It has yet to confirm a visible Hebrew menu label or subtitle, font scale and baseline against the original, wrapping, word reveal, or style and choice rendering. The generated subtitle currently uses one visual-order string and omits the fixture's bold markup. Complete the visual comparison and glyph audit before selecting a final face.

Build the atlas with `node build-atlas.ts <output-directory> <extracted-json>` using Node and the `@napi-rs/canvas` and `bidi-js` packages. Compile `HebrewProbe.cs` with Roslyn against the game's managed `mscorlib`, `netstandard`, `System`, `System.Core`, `UnityEngine`, `UnityEngine.CoreModule`, `UnityEngine.ImageConversionModule`, `UnityEngine.UIModule`, `UnityEngine.UI`, and `Unity.TextMeshPro` DLLs. Name the compiled helper `LittleMisfortuneHebrewMenu.dll`. Run `StageProbe.cs` as a console program with Mono.Cecil 0.11.6 and pass the original game DLL, compiled helper DLL and patched DLL destination. Place both DLLs in the staged copy's `Managed` directory and the atlas output in `Managed/KitorHebrewProbe`.

## Dual language build, 2026-12-15

The earlier prototype above is historical. The current build registers two additional LTR engine slots with per-row bidi conversion before glyph substitution. Slot 8 displays עִבְרִית and slot 9 displays עברית. The helper converts 326 pointed glyphs to their unpointed bases with plain.tsv. Each localized row uses a repeated private marker to give AC a length in displayed clusters. The setter expands partial runs from the right of each row. Rows above 48 graphemes use word breaks calculated at build time. This is an approximation of the available width. Narrow layouts, timing, nested UI fragments and partial mixed-direction runs need live review.

The staged macOS log records slots 8 and 9, startup at 8, and transitions between 7, 8 and 9. No managed exception was logged. The user confirmed earlier menu rendering. Access to the final game window was denied, so these log events do not establish visual correctness.

The 2048-square atlas uses Assistant Regular at 44 px with scale 1. The offline comparison uses system Helvetica at the same nominal size. Assistant body height is close to Helvetica lowercase, shorter than capitals, with a lighter stroke. Bold and italic are approximations in the comparison. No distinct Hebrew faces were added. All four styles still need in-game review. The offline sheet contains 356 cells including all 27 base forms. The raised yod, ascending lamed and descending qof and final forms follow their expected positions. No obvious clipped bounds or displaced rows were visible. Dense dots require inspection at gameplay size. Recreate both PNGs with node audit-atlas.ts ATLAS_DIR OUTPUT_DIR.

## Illustrated text and tutorial audit, 2026-12-19

The asset inventory covers 18,013 sprite, texture, font and TextAsset records across the Windows game's serialized files. The shipped handwriting is raster artwork in the diary and note sprites. No handwriting font was found in the game's Font inventory. Playpen Sans Hebrew was used at approximately 30 pixels for diary body lettering, with proportional adjustments for signatures and larger written labels, and no niqqud. Printed signs and guide text use Assistant or Noto Serif Hebrew. The 27-letter handwriting contact sheet was checked for body-height and descenders.

The 65 localized sprites include 10 Misfortune diary spreads, nine Benjamin diary text layers (his first spread has no separate English text sprite), nine doll messages, seven Protector guide pages, two letters, the newspaper, zoo displays and map, wanted posters, game title and other discovered written props. Original packed-sprite triangle geometry is baked into the replacement alpha to avoid drawing neighboring atlas pixels. The original artwork and localized images retain the same dimensions, position and pivot. The older staged macOS runtime logged all ten Misfortune diary substitutions. A subsequent build removed the runtime geometry override after Unity 2018 rejected it and bakes the geometry offline instead.

The static TMP inventory identified tutorial panels in levels 3, 5, 6, 20, 67 and 78, including movement, interactions, glitter, running, slingshot aiming and shooting, and the rhythm game across keyboard, mouse and controller. The new hook translates the selected English panel immediately in either Hebrew mode. The existing periodic mechanism also handles fixed UI labels and the zoo computer message, with the access code 27581 preserved. Source prompts and translations are editable in rendering-probe.json and static-ui.json.

The original Windows and macOS assemblies passed selective installation and restoration of all manifest files on macOS. Node's artwork catalog, subtitle metadata and both platform file inventories pass the package tests. The final gameplay scenes and native Windows rendering have yet to be observed. Text embedded in arbitrary backgrounds and video frames may require additional scene review.
