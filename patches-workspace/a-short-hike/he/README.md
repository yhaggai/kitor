# A Short Hike Hebrew rendering prototype

## Complete Windows text draft (2026-12-05)

The installed Steam Windows build is 20289045, depot 1055541, manifest 8994416012488509370. Its custom table contains 3,918 entries. `source/english.yarn_lines.csv` is an untouched copy of `AShortHike_Data/_LANG_Custom.yarn_lines.csv`; SHA-256: `001fde82fad2bd4a2123c06327cca4d955e9fbcf6d91f165c82387e39b766787`.

The editable Hebrew master is `translation.json` plus the non-overlapping ID maps in `drafts/*.json`. All **3,918 source entries** are covered, including dialogue, signs, choices, items, fish journal, menus, achievements and credits. Hebrew is written with niqqud in logical reading order. English source columns, IDs, speaker labels and scene names stay intact in exports. Control values and Latin credit names are preserved rather than translated. Text coverage is complete; this is not yet a verified playable Hebrew release.

Run `python build_translation.py` to validate and export `build/LANG_Hebrew.yarn_lines.csv` and `build/coverage.json`. An incomplete catalog requires `--allow-incomplete`, retains English for missing entries and exports an explicitly named draft. Validation checks duplicate/unknown IDs, protected markup and placeholders, intentional line-break counts, niqqud presence and CSV round-trip integrity. Niqqud presence is not a linguistic accuracy check. Run `python -m unittest discover -s tests -v` from this directory for the exporter regression tests. Review pointing, line lengths, names, composed fish labels and puzzle clues in context before release.

`glossary.json` records names, voices, terminology and unresolved evidence. The 2026-12-05 draft was written and revised by Codex; the exact runtime model ID and reasoning setting were not exposed in this session. Niqqud was authored directly during translation. An intermediate automatic-pointing pass on source rows 950–1549 (zero-based) was discarded: those 600 entries were rewritten directly from the English in the final pass. No automatic vowelizer is part of this build. The remaining batches were authored directly; `reused-authored-entries.json` copies complete authored short utterances to distinct source IDs, without inferring marks. Credits keep original Latin names. The source's `Speaker` column is unreliable in several scenes, so dialogue roles are resolved from exchanges without modifying original metadata. NPC identity links and provisional name pronunciations remain open review items.

Windows assembly inspection confirms that `I18n.SetLanguage` loads the `FONT` key through Addressables and expects both a Unity `Font` and a TMP font asset. It does not load a standalone TTF from the CSV's directory. `TextBoxContent.Reset` assigns text directly, and `Update` advances `maxVisibleCharacters`; no Hebrew bidi or combining-mark adaptation was found in these paths. Both TMP and Unity UI text are used by `TextTranslator`. The staged Windows integration below now exercises these paths; complete renderer verification remains pending. The original Steam installation is unchanged.

The developer's [custom translation instructions](https://steamcommunity.com/app/1055540/discussions/0/3581993633007919887/) document CSV loading and bundled font selection. Do not treat a CSV export or the older offline preview as evidence that Hebrew/niqqud renders correctly in-game.

## Earlier macOS rendering prototype

Target: Steam macOS build 20289045. The probe uses two entries from the GoatStart scene. Drafted by Codex (gpt-6.2-sol) for rendering verification.

Run `python3 build_font.py` with fontTools installed to generate the regular TrueType font. It covers all 27 Hebrew letters, including final forms. Latin, punctuation, and digits need the game's fallback fonts. The prototype includes niqqud with OpenType mark positioning. Styled faces are pending. The niqqud preview uses Pillow with RAQM, outside Unity. The offline preview compares both regular faces at equal nominal sizes and shared baselines. No in-game size adjustment has been measured.

To stage the probe, copy the app bundle and copy `Contents/_LANG_Custom.yarn_lines.csv` to `Contents/LANG_HebrewProbe.yarn_lines.csv` within it. Replace only the two matching LineText cells from rendering-probe.csv, keeping the original IDs and all other columns. Keep Hebrew text in logical order.

The game's developer documents a FONT selector for Chinese, Korean, Japanese, and Cyrillic. The local assembly exposes separate Unity and TMP custom font members. No native Hebrew or dialogue bidi path has been verified. The standalone TTF has yet to be wired into either renderer. The temporary app aborted at startup, and Launch Services rejected the staged bundle. Once startup works, check font loading, punctuation, wrapped lines, progressive reveal, and switching back to English before deciding where to apply bidi processing.

## Staged Windows renderer and font audit

`render-probe/HikeHebrewFull.cs` loads the complete CSV in an isolated game copy. It uses native TMP RTL, precomposed glyphs that preserve authored niqqud, a 64-pixel RASTER atlas with point filtering, and compensation for reversed Latin/numeric runs. The Unity UI adapter handles plain labels; rich-text UI and switching back to English remain unverified.

The Hebrew prototype fixes lamed's baseline, separates vowel marks from the body, moves colliding dagesh marks, and includes Hebrew maqaf. `audit_font.py` renders 27 letters and 334 authored clusters at shared baselines; sheets and metrics are in `render-probe/font-audit/`. Four font tests check the maqaf, lamed, unchanged composite letter outlines and mark/stroke intersections. These are geometry checks, not linguistic validation or proof of Unity rasterization.

To reproduce with an owned Windows build, install Python dependencies `fonttools`, `UnityPy` and `Pillow`; copy the game into a separate staging directory. From this directory:

```powershell
python build_translation.py
python build_font.py
python render-probe/build_probe_font.py <stage-directory> <original-game-directory>/AShortHike_Data
Copy-Item build/LANG_Hebrew.yarn_lines.csv <stage-directory>/AShortHike_Data/
./render-probe/install_runtime.ps1 -Stage <stage-directory> -OriginalGame <original-game-directory> -CecilPath <path-to-Mono.Cecil.dll>
python render-probe/audit_font.py
python -m unittest discover -s tests -v
```

The runtime compiler uses .NET Framework 4 and the game's Unity/TMP references; assembly patching was exercised with Mono.Cecil 0.11.6. Font replacement targets Font path ID 199 in this specific build. Extracted Pixellari and combined game fonts are generated locally and ignored by Git. Font tests explicitly skip when the combined font has not been built. Start the staged executable with its staging directory as the working directory and `steam_appid.txt` containing `1055540`.

Observed in-game: Hebrew dialogue with progressive display, sharp pixel text, translated title and controller icon. The latest mark-spacing, maqaf and numeric-order fixes have been built and installed, but the affected dialogue has not been re-observed. The controller-selected title screen did not advance through automated keyboard input. Full wrapping, styled faces, mixed markup and language switching remain pending. This is a development integration, not a release payload or a verified installer/uninstaller.

Kitor has a native macOS Steam download recipe for app 1055540, depot 1055542, build 20289045, manifest 8544185365233604858. The local Steam appmanifest and required bundle files were checked. This downloads the original game while the Hebrew patch is still in development.
