# Broken Sword Hebrew source extraction

Node 24.10.0, 7-Zip, npm ci, npm run typecheck, npm run extract -- /path/to/bs1-hebrew-installer.exe

Source [Hebrew Adventure sword1_v2](https://github.com/adventurebrew/HebrewAdventure/releases/download/sword1_v2/bs1-hebrew-installer.exe). The extractor checks the installer and dialogue payload SHA-256 hashes and reads the archive without executing it.

The Windows-1255 text is preserved in logical order with original spelling. Use (table,slot) within this patch version. Table is a physical ordinal. Gaps in classic scene numbering make it unsafe to equate this ordinal with a Reforged scene number. The 30 movie cues retain original frame numbers and tags. They can overlap dialogue and use different wording. Keep both sources.

Six VPAT source-copy spans require the classic source file with MD5 4edc865fa00933c7d7c9cf761ee3efb1 for full reconstruction. The missing file ranges are listed in missing.json. Unresolved slots include potentially empty pointers. Font samples and a standalone asterisk are preserved as hex in controls.json.

Reforged macOS Steam build 24431818 uses text.vt7a. The first four rows of classic table 1 align with English IDs 65536 through 65539 in 2d9938d7. The user confirmed the mixed-script visual-order probe. The extracted catalog is independent of that test build.

## Reforged integration

With Steam running on macOS, use launch.command for plain Hebrew or launch-nikud.command for the partially pointed edition. Choose עברית for both interface and subtitles. Voice acting is unchanged. Launching the original Steam installation restores the stock game.

The launchers reuse menu-4 and nikud-4 under ~/Library/Caches/kitor-bs1r respectively. When changing assets, bump the corresponding path in stage.ts and the launcher together to avoid reusing stale files.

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

The current catalog has 10,795 Hebrew entries out of 11,792. Remaining English includes hints, locations, objects and story summaries. Both editions use regular faces at the original nominal size. The generated comparison uses the rebuilt regular font for Latin and pointed Hebrew and Arial Unicode for plain Hebrew. It does not establish original-game font metrics or bold and italic coverage.
