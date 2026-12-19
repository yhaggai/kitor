# Broken Sword Hebrew source extraction

Node 24.10.0, 7-Zip, npm ci, npm run typecheck, npm run extract -- /path/to/bs1-hebrew-installer.exe

Source [Hebrew Adventure sword1_v2](https://github.com/adventurebrew/HebrewAdventure/releases/download/sword1_v2/bs1-hebrew-installer.exe). The extractor checks the installer and dialogue payload SHA-256 hashes and reads the archive without executing it.

The Windows-1255 text is preserved in logical order with original spelling. Use (table,slot) within this patch version. Table is a physical ordinal. Gaps in classic scene numbering make it unsafe to equate this ordinal with a Reforged scene number. The 30 movie cues retain original frame numbers and tags. They can overlap dialogue and use different wording. Keep both sources.

Six VPAT source-copy spans require the classic source file with MD5 4edc865fa00933c7d7c9cf761ee3efb1 for full reconstruction. The missing file ranges are listed in missing.json. Unresolved slots include potentially empty pointers. Font samples and a standalone asterisk are preserved as hex in controls.json.

Reforged macOS Steam build 24431818 uses text.vt7a. The first four rows of classic table 1 align with English IDs 65536 through 65539 in 2d9938d7. The user confirmed the mixed-script visual-order probe. The extracted catalog is independent of that test build.

## Reforged integration

With Steam running on macOS, use launch.command for plain Hebrew or launch-nikud.command for the partially pointed edition. Choose עברית for both interface and subtitles. Voice acting is unchanged. Launching the original Steam installation restores the stock game.

The launchers reuse menu-6 and nikud-6 under ~/Library/Caches/kitor-bs1r respectively. When changing assets, bump the corresponding path in stage.ts and the launcher together to avoid reusing stale files.

Use Node 24.10.0 and run npm ci, npm run typecheck, npm run build and npm run nikud. Inspect build/menu and build/nikud. The builder checks the original Steam text archive hash. Hebrew occupies the US slot (2d9938d7), leaving UK English available. The staged app changes the American label at four atlas scales and replaces 17 shared font slots. Other scripts may have limited coverage in the custom font.

## Manual pointing progress

The current batches cover 30 opening lines in nikud/paris.json and 299 interface strings in ui.txt, nikud/settings.txt, nikud/prompts.txt and nikud/tutorial.txt, including the tutorial (10034) and Experience (10032028 and 10032068–77). The interface files use ordered groups of IDs. Preserve ordering. George narrates the reflective opening in the first person. Interface prompts address players in the plural. See nikud/names.json for pronunciation decisions pending audio review. Authored manually in Codex without an automatic vowelizer.

Use the logical-order catalog in build/nikud/2d9938d7.json to find the next dialogue batch. Null Hebrew entries fall back to English. Check the original consonants and speaker context, then review the generated audit.png, bounds.json and comparison.png and test in game. The game needs the matching font and archive together. The renderer receives precomposed clusters and visual ordering per line. Verify the 44-character dialogue target at different resolutions.

## Review log

Codex hand-pointed the opening, the menus and the tutorial, then the Paris alley (131072–131081) and confirmations (10033001–10033038). The exact model identifier and effort for each batch were unavailable. The extracted text is the reference for the consonant checks. The launcher assumes extraction has already run. The game, generated archives, fonts and third-party extraction output stay local.

* George Stobbart (ג׳ורג׳ סטובארט, he/him, male) narrates to the player. The reflective Paris opening (65536–65537) gives way to dry observations in 131072–131081. Keep the pauses as his confidence in the drainpipe turns to irritation. No direct address in this alley batch.
* Nicole (ניקול, Nico, she/her) is mentioned in 65542. See nikud/names.json for name readings. The narrator’s gender does not determine the gender of an addressee.
* Interface instructions address a group. Confirmation questions use infinitives. Keep highlights as הדגשות and carry the chapter and epilogue labels into unlock messages.

The initial logical-order probe displayed משחק חדש backwards. The manual bidi conversion runs before glyph substitution and separately for each subtitle line. A two-line unpointed opening was observed with העיר on the upper line and קפה below. A pointed confirmation button was visible. Check pointer icons, highlighted phrases, long prompts, style differences, language persistence, English switching and the pointed opening in the game before release. Image signs and dialogue audio are outside this text patch.

## Reforged additions and verification

On 2026-12-16 Codex drafted 990 newly pointed translations by hand. The exact model identifier and reasoning effort were unavailable. The batches cover 17 dialogue and legacy lines in nikud/additions.json, 467 labels and captions in nikud/objects.txt, 448 hints in nikud/hints.txt and 58 recaps in nikud/story.txt. Brackets enclose a highlighted phrase. The builder converts them to keyword tags and wraps at word boundaries before ordering each line. The 52-character limit for help and recaps is provisional.

The hints alternate between George's first-person questions and plural instructions for the player. Preserve the shift from third-person narration to George's relieved, wry first-person voice at 10041052. The last paragraph echoes the first line in Paris. Names follow the classic dialogue where possible. The 36 added dictionary entries need audio review.

Both archives contain 11,785 Hebrew entries. The original asterisk, date format and five chess coordinates stay unchanged. The pointed edition covers 1,319 entries. The other 10,466 existing lines still need niqqud. Run npm test after building both variants. The tests compare the two logical catalogs, verify the unchanged entries, check the markup and wrapping of every hint and recap, and check glyph availability. The regular-face sheet showed no obvious clipping in 27 letters and 325 clusters. The font size is unchanged. Bold, italic, in-game wrapping of help screens and menu persistence need visual review. The signed build started and exited normally before capture.

Kitor detection covers the installed macOS Steam folder and its BS1R.app bundle. Both resolve to the bundle. Set KITOR_BS1R_STEAM_ROOT to the Steam game directory for the optional live portion of the Rust test. The registry uses the English Steam cover and a text-free Steam banner. The native macOS Steam managed download is configured for app 2544110, depot 2544112, build 24431818, manifest 2032767318344567236. The installed appmanifest and required files were verified. There is no published Hebrew cover, Windows verification or installable Hebrew Kitor package yet. Keep the patch list empty until packaging, restoration and release checks pass.

### Hebrew artwork

Both launchers use title-he.png for the English menu art at 2×, 3×, 4× and 6× and for the opening title. The edition name is part of the Hebrew logo, so it appears with the title instead of fading in a second later. Other languages sharing the English artwork in the staged copy can also show this logo. The Steam installation is unchanged.

The Kitor cover pair and title are documented in provenance.json. The Hebrew artwork is generated and differs in some details from the original. The Europe map and destination postcards still have English labels embedded in shared images. The clickable destinations have Hebrew text in the catalog. French scenery and historical manuscript lettering are preserved.
