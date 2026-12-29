# Primordia Hebrew beta

## Candidate 0.2.4

Corrected Hebrew alignment in setup and warning panels. The in-game guide uses the compact kiosk font to keep text above Continue.

## Candidate 0.2.3

Steam build 27697428. The Windows x64 launcher embeds the verified patch, checks the game files and uses temporary settings and saves. The Steam installation is read-only. Use Play.cmd as described in launcher/README.txt. Windows gameplay awaits the owner's test. The release gate remains closed.

GPT-6 reviewed subtitle evidence and corrected 43 keyed entries in editorial-edits.json. Reasoning effort was unavailable. See subtitle-review.json for the queue. All 61 names were checked against the audio, including Nathaniel in comm140.ogg. Fourteen additional sprites include all map labels. See ASSET-AUDIT.md for exclusions. Shared title, environmental and keypad sprites remain Hebrew while installed.

From a fresh checkout, first run `bun kitor/tools/hydrate_patch_inputs.ts --manifest patches-workspace/primordia/he/patch.universal.candidate.json` at the repository root.

## Artwork in 0.2.2

GPT-6 prepared the Hebrew artwork and companion translation. Reasoning effort was unavailable. The Hebrew selector uses ten illustrated Gospel slots. Shared title frames and keypad prompts remain Hebrew when switching languages until uninstall. The title lettering uses an image-generated transparent Hebrew design. Keep title-he.png with the build sources. The original voice track, puzzle inputs and gallery originals remain unchanged. See the later audit for the diagram and signs.

On macOS, run `swift fallen.swift "$R/../../../Fallen.pdf"` here to typeset fallen-he.txt beside each original page. Keep the resulting Fallen-he.pdf local for personal reading. It includes the original illustrations and is excluded from the patch.

The editable source is [translation-catalog.csv](translation-catalog.csv). Change only the Hebrew column and keep logical order, niqqud, voice cues, numbers and bracket breaks. The 7,064 editable keys include eight whose exact text is shared by duplicate dictionary entries. The build expands the duplicates and restores fixed output from sources.csv. Do not edit the generated primordia.csv. The CSV migration was byte-identical to the reviewed draft. The older pass notes below describe intermediate work.

Use Node 26.15.1 in this directory. Set R to the clean Steam 27697428 Primordia.app/Contents/Resources directory. Development uses an isolated output under local-play and never packages the game or its speech. The build verifies clean input hashes, regenerates the dictionary and font tables together, and checks layout and kiosk clues. Run the platform builds one at a time because they share an intermediate archive path. Set W to the verified Steam Windows depot 227001 folder.

```sh
npm ci
npm run typecheck
npm test
npm run build -- "$R"
node gui.ts "$R/ac2game.dat"
node uses.ts "$R/ac2game.dat"
```

From the Kitor repository root, run the package builder after generating or hydrating inputs.

```sh
bun kitor/tools/build_patch_packages.ts --platform osx --output dist/patches patches-workspace/primordia/he/patch.osx.candidate.json
```

The installation root is the Resources directory. Kitor reconstructs ac2game.dat from the user's verified file, changes the kiosk and achievement font references in ENGV.tmp, updates the translation setting in acsetup.cfg and installs Hebrew.tra. Use Kitor's journaled uninstall. Extracting the ZIP into the game folder does not install it. English remains available. The seven-slot selector replaces Hungarian with Hebrew while installed. Voice audio stays original. Dialogue uses niqqud. Space-constrained title artwork and kiosk pages use compact unpointed text. Enter search terms in English. Some text embedded in artwork is still English. Script-built labels and complete gameplay need further testing.

The toolbar uses Hebrew in all button states. New saves preserve the corrected achievement spacing. Older saves can retain clipped text. Latin names appear reversed during entry and display correctly in the save list. Start a new game for testing.

For the Windows candidate, run the following from a clean copy of this workspace after npm ci, then run the second command from the Kitor root.

```sh
npm run build -- "$W" --windows
bun kitor/tools/build_patch_packages.ts --platform windows --output dist/patches patches-workspace/primordia/he/patch.windows.candidate.json
```

The verified Steam Windows archive Primordia.ags matches the Mac archive byte for byte. ENGV.tmp, acsetup.cfg and the six bundled translations also match. The Windows target is the folder containing Primordia.exe. The executable is fingerprinted during the build and remains unchanged. Kitor installed and uninstalled both candidate ZIPs on disposable copies on macOS. All four output hashes matched per platform. All three backups restored exactly with permissions intact, Hebrew.tra was removed and two unrelated saves survived. Native Windows execution remains unverified. The registry lists both original game layouts without advertising an unpublished patch.

## Combined Kitor candidate

Build both Steam editions sequentially from the same catalog. In a clean workspace with dependencies installed, run the following.

```sh
npm run build -- "$R"
npm run build -- "$W" --windows
node universal.ts
```

From the repository root, validate and package both platform plans together.

```sh
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches patches-workspace/primordia/he/patch.universal.candidate.json
```

The combined manifest keeps the two original archive names and shares the Hebrew dictionary, settings and reconstruction instructions. The combiner refuses mismatched metadata, input fingerprints or outputs. Only use a combined candidate after both platform builds and the combiner succeed. It is a local Kitor package, with no public download URL.

The detection tests accept KITOR_PRIMORDIA_MAC pointing to the Steam folder containing Primordia.app and KITOR_PRIMORDIA_WINDOWS pointing to the folder containing Primordia.exe. With both variables set, the following checks run against the owned folders and temporary databases. Without those variables, the tests use generated fixtures.

```sh
cargo test --locked --manifest-path kitor/src-tauri/Cargo.toml --lib primordia_
cargo test --locked --manifest-path kitor/src-tauri/Cargo.toml --lib services::steam_download_service::capability_tests
```

## Development log

# Primordia Hebrew prototype

Steam 227000, macOS build target 27697428, AGS identity 263302343, CLIB 30. Node 26.15.1. Run npm ci and npm run typecheck, then node inventory.ts "$R" and node prototype.ts "$R/German.tra" with R set to Primordia.app/Contents/Resources. Inventory merges six dictionaries by raw key and duplicate occurrence. English uses a reversible Latin-1 view. Check non-ASCII encoding before editing. The CSV is the master. first.ts records the initial GPT-6 draft from German dictionary ordinals 1–38 plus exact menu matches, effort unavailable. Never apply it to another edition.

The UTF-8 native RTL probe is incomplete. Test on a disposable copy only. Check active keys against game scripts before treating the union as player-visible coverage.

Steam completed build 27697428. Both game and engine are 3.6.1.35. Run node archive.ts "$R/ac2game.dat" to index script references. These are candidate literal matches, including some false positives in binary data. GPT-6 drafted the first 47 distinct spoken keys of rooms 5 and 6 in archive order. The bitmap probe uses original Kitor drawings from patches-workspace/shivah/he/hebrew-glyphs.ts. Native UTF-8 with direction 2 produced reversed English in room 5 and a blank panel after Start. The language selector displayed English. Only use bitmap.ts with an isolated local-play copy. The --plain dictionary strips marks only for the diagnostic build.

Mac renderer check, 2026-12-28. With the original byte encoding, direction 2 and extended WFN tables, the opening lines in room 5 rendered right-to-left in gold and green, including wrapped text and * emphasis. This only verifies the unpointed probe. The title menu still says English and the next panel is blank. Untranslated fallback English may reverse. Config in the copy uses window=640x400 and translation=Hebrew. Launch from Resources with ../MacOS/AGS --windowed --localuserconf --user-data-dir "$PWD/../../../saves" --translation Hebrew --noaudio --log-stdout=all:info. Do not distribute the copied game.

GPT-6 drafted 56 room28 cues and 62 remaining rows containing whole words generator(s), conduit(s), spark plug, ignition or conductive putty. Original dialogue clips were checked with listen.ts on the installed speech.vox. The pointed prototype requires both node prototype.ts "$R/German.tra" --pointed and node bitmap.ts "$R/ac2game.dat" --pointed after any CSV edit. Copy Hebrew.tra into the test Resources afterward. UTF-8 lookup succeeds with game28.dta offset 298 changed from 1252 to 0, following Unavowed. Room 5 showed pointed Hebrew and native RTL across two lines, but line spacing was too small. A subsequent change sets slots 0 and 1 to 16 px spacing and needs visual verification. Numeric runs are pre-reversed in the display only. Verify 10 in room 28, and test parentheses and formatted placeholders.

The fixed language wheel uses the Hungarian slot for Hebrew while installed. Hungarian.tra stays untouched and the original selector is restored with the original archive. Test build with 291 entries showed Hebrew title buttons and עברית. Cycled through Turkish and English and back to Hebrew. The first two-line Crispin subtitle now has 16px spacing and no collision in room 5. The title buttons use unpointed lettering to fit 10px artwork. Credits in room69 are intentionally not reassigned to the Hebrew team.

GPT-6 drafted 65 settings, menu and save/load entries plus four startup/confirmation entries. See ui-pass.ids. Overlay widths initially extended off screen at 500px with right-aligned text. The three first-launch Mac overlays are now constrained to the panel and Font7 has 16px spacing.

GPT-6 drafted the 14 help pages and hints in tutorial-pass.ids. The 309-row build started with Hebrew selected without --translation, using the isolated configuration. Start now displays the Mac Ctrl-click instructions inside the panel and the shortened המשך button fits on a single line. Check the English overlay and other languages for regression because the fixed overlay widths are shared. Check tutorial pages, game settings, autosave and manual saves in gameplay. Re-run the font audit after any CSV change because code assignments depend on the active set.

GPT-6 drafted the remaining 77 room 6 keys and 122 room 1–4 keys after the power puzzle and opening passes. The objects and inventory pass added 132 rows (inventory-pass.ids). Names were checked against ego740, ego1938, ego1033, ego1535, cris176 and ego88. Run node coverage.ts for the current candidate count, which only measures dictionary and raw scene matches.

For the 640-row master, run node check.ts, node audit.ts and node comparison.ts after building and copying both files. The bitmap audit inspects 31 WFN slots, validates letter-and-mark combinations against embedded bytes, and rejects identical glyphs. All 320 current combinations were reviewed on the sheet. Initial collisions between dots and consonant strokes were fixed. Lamed rises, yod is raised and the final descenders and qof pass below the baseline. Narrow glyphs still have little separation at this scale. Header guides mark the seven-pixel Hebrew body. ASCII was moved down two pixels for slots 0, 1 and 7 in the pointed build. The comparison uses the rebuilt English glyphs at the adjusted baseline. This change and the new inventory labels still need in-game checks including switching back to English. The offline comparison does not cover the remaining font slots.

GPT-6 drafted 93 additional spoken entries for rooms 7–10 and 85 for room 11. The token check exposed a missing question in the battery exchange. Restored &146 and realigned the subsequent lines through &2177. The scene helper now records source IDs and rejects replay of a recorded batch. Use node scene.ts global to inspect shared game28.dta speech. The 818-row build passed token and font checks with 332 glyphs before a vowel correction to the description of Goliath as a nemesis.

GPT-6 added 80 entries across rooms 12–14 (knot and brain batches). Checked Alpha, Beta and Gamma against ego265. The 898-entry build passed dictionary readback, token checks and bitmap audit with 334 glyphs across 31 slots.

GPT-6 added 150 entries through room 18. These comprise 110 spoken lines, 29 monitor responses, seven deliberately distorted strings and four station announcements. Use node gaps.ts '^room15\.' to inspect remaining non-speech candidates, including internal identifiers. The Hebrew source for the seven distorted strings is readable. distortion.ts applies the source word and letter reversals by grapheme before glyph mapping. Run node --test distortion.test.ts. Confirm the puzzle and padding in the game. The 1048-entry build passed token checks and the 31-slot audit with 338 distinct glyphs.

GPT-6 added 39 lines for rooms 19 and 20. The 1087-entry build passed npm run typecheck, node --test *.test.ts, dictionary readback, token checks and 31-slot audit (339 glyphs). The numeric check groups decimals with their subdivisions so the building code reference survives intact in simulated RTL.

GPT-6 added 136 entries across rooms 20–24 (street, water, bridge and tower). Audio checks included ego1303, ego1590, ego2183, clar415, ego1612, cris1466, clar417, ego1622, clar418, clar173, clar175, clar176 and clar169. A grouping separator between digits is preserved in RTL alongside the building citation. Typecheck, three test cases, readback, token checks and bitmap audit passed at 1223 drafts with 344 glyphs across 31 slots. Dialogue choices and unvoiced messages are tracked separately from room speech.

GPT-6 added 25 street and commentary captions and 51 spoken lines in rooms 26 and 30. Checked both street recharge messages for explicit line breaks and per-line leading spaces. Check fit in game. Audio review of six caption names remains pending in names.json. At 1299 drafts the dictionary, token and embedded font audits passed (347 glyphs).

GPT-6 added 11 bus stop lines in room 31. The replacement word יוֹם deliberately leaves the unit דַּקּוֹת stranded on the sign.

GPT-6 added 251 entries, completing matched speech for rooms 32–40 and opening the council flashback in 41. The identifier check now compares full Latin runs, including form 27b-6. All four regression tests passed. The 1561-entry build passed readback, formatting and 31-slot bitmap checks with 354 distinct glyphs.

GPT-6 added 309 entries through room 50, including three unvoiced court alerts. Reviewed the original recordings listed in voices.md and names.json, plus mmro192, arbi9, char9, cris917, ego1864 and ego1896. At 1870 rows the typecheck, five tests, dictionary and token checks and audit of 355 glyphs in 31 slots passed. The new test exercises angle brackets and the complete ordinance reference. The listening tool now reports missing speaker files by name.

GPT-6 added 176 entries from the final room sequence, including 21 unvoiced epilogue lines in rooms 54, 55 and 58. Checked clar285, ego2258 and ego2249. At 2046 entries all room speech with dictionary matches is drafted. The separate game28.dta has 174 of 4130 matched cues drafted. This does not cover all on-screen text. Two unmatched candidates still need classification. Five tests, typecheck, dictionary checks and the 31-slot audit (356 glyphs) passed.

GPT-6 added the first 40 remaining global responses (shared1). Run node room-evidence.ts against ac2game.dat to verify the two raw unmatched candidates. Both occur in binary data outside the compiled scripts (room1 block 6, room46 block 1). Keep them visible in the raw coverage report for future builds. Confirm the addressee of ego1107 in gameplay.

GPT-6 drafted 255 spoken responses and 11 menu or object entries in shared2 through shared5 and pairs. After comparison, 201 additional matching entries received the previously authored translation with their own cue and spacing. approved-pairs.csv records the ID pairs as a historical review log. Run node parallels.ts to inspect current differences or add --pending to see repeated lines with missing drafts. Keep gender and situational differences. Voice samples included cris609, ego964, ego1123, ever98, ever83, cris516, ego514, ego516, ego520, ego574 and cris534. The 2553-entry build passed typecheck, five tests, dictionary and token validation and the 31-slot audit with 356 glyphs.

GPT-6 added 139 shared responses in shared6 and shared7. Checked ego1148, leop205, leop209, clar234, leop215, 18771, 18774 and ego1172. At 2692 drafts, 795 of 4130 shared cues are translated. The dictionary, token and 31-font checks passed with 359 glyphs.

GPT-6 added shared8 through shared11 (300 spoken entries) and 71 other entries from shops, maplabels, merch and look. Audio checks included the new names in names.json, leop135, leop137, ego1230, ego1213, cris1003, ego1264, ego1267, ego1269, ego988, fore70, fore76, fore77, cris617 and ego1296. The build passed token and font checks with 3063 entries and 359 glyphs. The three-line litigant restriction keeps the opening and closing parentheses on separate lines. Check the map hover labels and journal widths in game.

GPT-6 drafted 291 spoken entries in shared12 through shared15 and 43 journal fragments for the Rex case. See voices.md and names.json for audio evidence. Updated the tape deck terminology to רְשַׁמְקוֹל for the reel-to-reel machine. At 3397 drafts (2911 voiced), typecheck, five tests, dictionary readback, token checks and the 31-font audit passed with 359 glyphs. This is a partial local Mac test build.

GPT-6 added 149 spoken entries in shared16 and shared17. At 3546 drafts, 3060 voiced, dictionary and token checks and the 31-slot audit passed with 359 glyphs.

GPT-6 added 94 shrine dialogue entries in shared18 and shared19, then reused 38 reviewed matches including the selectable answers and simultaneous Alpha and Beta text. See approved-pairs.csv. At 3678 entries, 3163 voiced, token validation, dictionary readback and the 31-slot audit passed with 359 glyphs.

GPT-6 added 50 spoken entries in shared20. Slash-separated identifiers now stay intact in RTL, covered by a new test. At 3728 drafts (3213 voiced), typecheck, six tests and dictionary validation passed. Windows depot 227001 public manifest 8248046859383091666 identified, shared depot 227004 already installed. Both Steam console attempts failed with No connection on Dec 28. Check live status before retrying.

GPT-6 drafted 159 voiced entries in shared21 and shared22. At 3887 drafts (3372 voiced), dictionary readback, number and token checks and 31-font audit passed with 359 glyphs.

GPT-6 drafted shared23 (96 voiced entries). At 3983 drafts, 3468 voiced, dictionary readback, token checks and 31-slot audit passed with 361 glyphs.

GPT-6 drafted shared24 (74 lines). At 4057 entries, 3542 voiced, typecheck, six tests, dictionary and token checks and 31-font audit passed with 361 glyphs. check.ts also verifies enclosing angle brackets after simulated RTL reversal of the compiled translation. Actual in-game wrapping remains to check.

GPT-6 drafted shared25 and shared26 (124 voiced entries). With 4181 drafts (3666 voiced), dictionary readback, token checks and 31-font audit passed with 362 glyphs.

GPT-6 drafted shared27 and shared28 (145 spoken entries). At 4326 drafts, 3811 voiced, dictionary readback, number and token checks and the 31-slot audit passed with 363 glyphs.

GPT-6 drafted 127 spoken entries and 13 final choices. Compared all 13 new choices against their voiced versions including feminine address to MetroMind. At 4466 drafts (3938 voiced), dictionary, number and token checks and the 31-font audit passed with 363 glyphs.

GPT-6 drafted shared31 (77 spoken entries). At 4543 drafts (4015 voiced), typecheck, seven tests, token checks, dictionary readback and 31-font audit passed with 364 glyphs. Leading decimal points in .7 are protected in RTL. Added regression cases for the version, votes and inference labels.

GPT-6 drafted 82 voiced entries in shared32. At 4625 entries (4097 voiced) the dictionary, token and 31-font audit passed with 364 glyphs. Verified the three archive code fragments after reversing the compiled payloads for display, including the final leading zero.

GPT-6 drafted 153 spoken entries in shared33 and shared34. At 4778 drafts (4250 voiced), dictionary, token and 31-font checks passed with 364 glyphs.

GPT-6 drafted 93 spoken responses and 14 Primer choices. Preserved the medal option trailing space and checked all drafted rows for trailing space presence. At 4885 drafts, 4343 voiced, dictionary readback, token and 31-font checks passed with 364 glyphs.

GPT-6 drafted shared36 (113 spoken entries) and matched 16 selectable answers to cues 929–944. Compared compiled payloads with cue removed, retaining the extra trailing space in the option for 939. At 5014 drafts (4456 voiced) the dictionary, token checks and 31-font audit passed with 364 glyphs.

GPT-6 drafted 104 spoken entries and four verdict choices. At 5122 drafts (4560 voiced), dictionary, token and 31-font checks passed with 364 glyphs. The exact Steam Windows manifest request failed with No connection at 22:12:22 on Dec 28.

GPT-6 drafted 93 entries. language-variants.ts isolates two German alternative lines from the shared queue (4128 remaining eligible keys in total, 3120 drafted). Verified English source counterparts for &1009 and &1270 in Hebrew.tra. At 5215 drafts, 4653 voiced, typecheck, seven tests, dictionary, token checks and 31-slot audit passed with 364 glyphs.

GPT-6 drafted 82 spoken hints. At 5297 drafts (4735 voiced), dictionary readback, token checks and 31-slot audit passed with 364 glyphs.

GPT-6 drafted 161 shared dialogue entries in batches 40–43. At 5458 drafts (4896 voiced), typecheck, eight tests, dictionary readback, token checks and 31-slot audit passed with 364 glyphs. The &480 imitation reverses the sentence by grapheme at build time.

GPT-6 drafted 79 shared hints in batches 44–45. At 5537 drafts (4975 voiced), dictionary readback, token checks and 31-slot audit passed with 364 glyphs.

GPT-6 drafted 89 shared dialogue entries in batches 46–47. At 5626 drafts (5064 voiced), dictionary readback, numeric runs including 0001–0003, and 31-slot audit passed with 364 glyphs. The Memorious legacy and shared search response avoid conflicting gender references.

GPT-6 drafted 65 shared entries in batches 48–49. 5691 drafts (5129 voiced), nine tests, typecheck, token checks, dictionary readback and 31-slot audit passed with 364 glyphs. Kiosk hints retain exact English search terms. Preserve the Redlien typo, ART acrostic, mixed case and letter positions when authoring the terminal pages. Check query width in game.

GPT-6 drafted 100 shared entries in batches 50–51. At 5791 drafts (5229 voiced), dictionary readback, token checks and 31-slot audit passed with 365 glyphs including יֻּ.

GPT-6 drafted 93 shared entries in batches 52–53 and revised fe7e77e27385b001-1 for the rhyme. At 5884 drafts (5322 voiced), dictionary readback, token checks and 31-slot audit passed with 365 glyphs.

GPT-6 drafted 103 hints, trade responses and datapouch notes in batches 54–55. At 5987 drafts (5425 voiced), dictionary readback, token checks and 31-slot audit passed with 366 glyphs. Journal &2144 uses Redlien as in the OBLIQUE page.

GPT-6 drafted 123 entries in shared batches 56–57. At 6110 drafts (5548 voiced), typecheck, ten tests, dictionary readback, token checks and 31-slot audit passed with 366 glyphs. Number-only group sequences keep spoken order.

GPT-6 drafted 113 entries in shared batches 58–59 plus 13 variants and a menu choice in variants60. At 6237 drafts, 5674 with speech prefixes including stock variants, no eligible room or global speech gaps remain. Padding-aware checks now include three leading-space keys. The five remaining speech-prefixed stock keys are German, Spanish or Turkish alternatives with translated English counterparts. Typecheck, 11 tests, readback, token checks and all 31 bitmap slots passed with 367 glyphs. Still classify 1646 non-speech candidates matched by scenes and review remaining stock-only entries.

GPT-6 drafted 106 table labels and 11 GUI/map strings (61–62). At 6354 drafts, 31 font slots and 367 clusters passed. Run node uses.ts with ac2game.dat after gui.ts. The readers adapted from Kitor Unavowed recover 89 SCOM sections and 247 distinct nonempty display strings from character, inventory, hotspot and object tables. All 247 are drafted. Exact call sequence and display collision checks identify 431 GameOnce keys in event-keys.csv. Rubble is also an object name and deliberately retained. Other nearby symbol names are review leads only. Map labels use short forms including דין for court to fit 27px. Check these plus two-line achievement wrapping in game. Sarah Elmaleh transliteration is provisional.

GPT-6 handled the datapouch and controls (63–68), including deliberate unchanged number groups, identifiers and kiosk keywords. At 6509 drafts, typecheck, dictionary readback, token checks and the 31-slot audit passed with 367 glyphs. After rebuilding the isolated archive, node pda-width.ts checks 203 distinct keys including reset/error, skipping Italian, French and de robots. Both list boxes use font 7 with a 62-pixel width. The longest rows fill that width. Check actual clipping, baseline and scrolling at runtime. Some barter descriptions and the shopping list use abbreviations for space.

GPT-6 drafted 106 entries in passes 69–74 including the HORUS log, gallery and settings. At 6615 drafts, typecheck, 11 tests, dictionary readback, token checks, datapouch measurements and 31-slot audit passed with 368 glyphs. Run node caption-width.ts after rebuilding fonts. It checks all 28 gallery captions at 135px and 50 log lines at 192px. Some captions are condensed, particularly the Fallen illustrations and early build description. McIlven and Fallen remain in Latin. Check bonus menu descriptions and creator name pronunciations in context. Static measurements do not confirm vertical clipping or runtime resizing.

GPT-6 processed 286 keys in passes 75–78 including preserved Latin names, credits, commentary and blooper headings. The CreditSequence module at 2686644 calls GetTranslation at words 1284 and 2267. Check actual scrolling, commentary wrapping and pronunciation of credit-only names at runtime. The blooper jokes use provisional equivalents from the titles. At 6901 drafts, typecheck, 12 tests, readback, token checks, 31-slot audit with 368 glyphs, datapouch and caption widths passed.

GPT-6 processed 188 entries in passes 79–82 including 69 reviewed matches, dialogue choices, Gimbal messages, Shikaka's waiting line and 29 achievements. Achievement IDs stay in English. At 7089 drafts all 12 tests, typecheck, dictionary and token checks, 31 fonts with 368 glyphs, datapouch and caption checks passed. Run node achievement-width.ts for the 121px panel. Titles fit one line and descriptions fit two at font 7. Check vertical space and actual hover text in play.

GPT-6 passes 83–85 cover three diagnostics, Cornelius and 9 of 77 kiosk pages. At 7102 entries typecheck, readback, token and 31-slot checks passed. The editable kiosk text retains niqqud. Label17 has 152x110 pixels for up to 13 rows. Use slot 14 with 8px spacing and unpointed compact glyphs at U+00E0 through U+00FA. Run node kiosk-width.ts to verify the built dictionary and slot and render samples/kiosk.png. The welcome preview shows LAWS, HISTORY and LANDMARKS in readable order. Verify Label17, other language font switching, compact letters, hover text, page turns and typing in game. English queries remain deliberate.

GPT-6 passes 86–95 completed all 77 kiosk pages. Source (l) is a digit substitute in the bitmap font and shown as (א) for part one. English input is deliberate. After building, run node kiosk-width.ts and node kiosk-clues.ts. These read back compact glyphs and compiled strings, estimate wrapping for the two Dunes entries and check puzzle clues in simulated RTL order. Test typing, auto-wrap, font selection and puzzle progression in both kiosk states in play. At 7170 drafts, 12 tests, typecheck, readback, token checks, 31 slots with 370 glyphs, achievements, captions, datapouch and kiosk checks passed.

GPT-6 passes 96–98 completed the remaining action labels, non-voiced dialogue, names, diagnostics and a preservation review. Reasoning effort unavailable. Of 8079 rows, 7227 have targets including 154 exact source matches (credits, puzzle strings and other unchanged content). The remaining 431 GameOnce-only keys and 421 reviewed non-targets in preserved.csv are excluded. Run node catalog.ts. The build checks all stable IDs, duplicate consistency, omissions and protected keys. Run node uses.ts "$R/ac2game.dat" against the clean game to recheck 89 compiled scripts, event keys and 247 labels. Static checks at this milestone passed for dictionary, token order, 31 slots with 370 glyphs, kiosk, captions, datapouch, achievements, typecheck and 12 tests. In play check action concatenation, prime-number layout, kiosk search and character names set by scripts. Translation of a name in the dictionary does not guarantee the script requests translation.

## Managed preview checks

The debug registry pins the universal ZIP by checksum and sets publish to false. Build it from the repository root with
`bun kitor/tools/build_patch_packages.ts --universal --output patches-workspace/primordia/he/dist patches-workspace/primordia/he/patch.universal.candidate.json`.

With an entitled Steam session, the opt-in test downloads into a temporary library and checks detection, installation, the resolved native executable and rollback. Allow at least 5 GB. Run
`cargo test --locked --manifest-path kitor/src-tauri/Cargo.toml --lib primordia_managed_steam_preview -- --ignored --nocapture`.
The macOS test passed on 2026-12-29. The separate playable copy was checked for Hebrew title, selector, startup instructions and wrapped dialogue with Crispin. Managed GUI launch, native Windows play, the production editor submission and remaining scene checks in SUBTITLE-REVIEW.md are pending.
