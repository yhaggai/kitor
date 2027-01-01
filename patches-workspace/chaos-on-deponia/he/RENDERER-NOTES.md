# Chaos on Deponia runtime text

## Local macOS investigation

Steam build 1499260, game 3.3.2351, Visionaire 4.2.5 build 1185, x86_64 under Rosetta. In the main-menu probe the built-in drawFont call succeeded but omitted Hebrew letters from the mixed Hebrew/Latin sample. An AppKit label drawn through package.loadlib on the main thread displayed pointed Hebrew. See work/live/probe.png. The probe did not establish the capabilities of every embedded font.

A live lookup probe resolved all 19,701 text IDs in about 0.096 CPU seconds with getObject("(14,id)") using the numeric ID. Indexed access repeatedly sorted the table, taking about 57 seconds at startup. Each hook retains its own validated references and re-reads language and audio fields before changes.

## Candidate

- The Lua preflight checks all module exports, the generated manifest checksum and numeric keys before applying text masks. Both English hooks retain the original strings for restoration. The mask carries the pause suffix. The displayed text keeps authored marks and punctuation.
- Both scripts share the same table of 17,837 speech and 232 commentary entries. The 17,404 original style mappings remain intact. Of those, 17,298 apply to emitted speech entries. The remaining 771 emitted entries use the prior fallback policy.
- runtime/speech.lua sends numeric IDs and coordinates through no-argument exports. The instance slot and catalog ID are separate. The picker encloses each draw in a frame so hidden, empty and switched-language frames clear stale views. Stops and slot replacements clear immediately.
- runtime/speech.m measures Arial Bold with RTL paragraphs and a separate black stroke and shadow. Width and height limits are 790 by 240 for speech and 1600 by 360 for commentary, in 1920 by 1080 units. Speech follows the engine position with the previous 40-unit baseline offset. Commentary keeps its top anchor. The transparent views ignore hit testing.
- Choices, menus, variable labels and scrolling credits use live AppKit text. Only the illustrated title signs use the sprite cache. Movie captions use a separate AppKit timer during playback. The Windows executable is PE32 x86 and cannot load this AppKit module.

## QA evidence

The disposable app used local HOME and CFFIXED_USER_HOME, a separate profile, disabled Steam integration and a sandbox denying network access and access to the original Steam and Daedalic data. The test launch used windowed mode and skipped videos. All captures are private under work/live.

- The stock banner script conditionally loads lua/io. On one startup the game had applied masks before installing the renderer, leaving buttons blank. The English script now explicitly requires the same module, using Lua's module cache to avoid duplicate installation. A fresh run reached scene 176 with Hebrew labels (fresh-menu.png).
- New Game action 12923 and inventory-mode action 49598 reached the inventory chooser (inventory.png), then scene 175 and tutorial scene 211. These actions exercise the game logic independently of input delivery.
- In scene 211, commentary.png is Rufus line 106233 and commentary-real.png is Rufus line 106236 despite the filenames. simultaneous.png shows Bozo with a choice. poki2.png shows developer commentary 135864 from the tutorial's own action 53744. The two speaker actions 50488 and 46883 played sequentially. The logs are under work/evidence.
- The game reported an absent DialogPartConditionValue field during choices. The final build drops this diagnostic read. The condition and negate fields used by choice visibility are unchanged.
- On the repeat run, separate Cocoa mouse movement, down and up events reached the game's picker and native controls. English and Hebrew selections persisted successfully in the disposable copy (english-menu.png, hebrew-menu.png, click-trace.log). Cancel worked in the confirmation prompt. Continue entered scene 211. The enlarged Rufus crop quality.png shows niqqud and the outline.
- In a controlled scene 211 test, injected slots 801–803 used Bozo 122846, Rufus 105683 and commentary 135864. synthetic-a.png and synthetic-b.png show motion. synthetic-clear.png shows the injected text gone while natural speech continues. The artificial labels can overlap natural dialogue. No collision avoidance was added. This is not evidence of a naturally occurring three-speaker exchange.
- QA audio was muted. Original sound-field preservation is checked separately from audible playback. Unfocused launches can minimize during the intro. Fullscreen, other displays, Windows real-time layout and whole-game visual coverage remain unverified.

## Initial font prototype comparison

The local macOS beta input ZIP is 68,766,574 bytes. The first prototype ZIP was 11,641,542 bytes (83.1% smaller), SHA-256 `02592f070f3757df0b0902766ac3f9667fd5cc1bc6e8f77dfc93608bd8ec4492`. Both archives use the same compression and manifest conventions. They are generated locally and have no release registration. Node 26.15.1 typechecking and all 11 tests passed, along with the catalog, archive and delta checks.

The initial font smoke run reached scene 211 via native Continue action 33961 after a simulated Continue click stalled. The earlier Continue click worked. Rufus 106229 and 106233 retained the English tutorial audio references Tut_2_001.opus and Tut_2_005.opus respectively. The line cleared and clicking Bozo opened two Hebrew choices. No invalid-field warnings or errors appeared in this run. See final-load.png, final-dialogue.png and final-choices.png. Both disposable apps were stopped and removed.

## Native selector probe with one flag

The original game exports DE|DE, EN|EN, XX|FR, IT|IT, ES|ES, XX|RU, XX|PL, XX|BG, XX|TR and BackupLanguage. It recognizes HE in lang_ISOTable and includes lang_flag_sub_HE (object 17320), lang_flag_dub_HE (17281) and the sys_language_HE condition. Neither voice nor text has a playable Hebrew slot. The original selector has four voices and nine subtitle languages. The isolated stock game confirmed DE|EN through action 52132.

The macOS candidate no longer includes the custom language buttons or their six PNGs. Its runtime/native-language.lua wraps the game's own startLangAnimations and setSelectLanguage. Appending HE after animation creation failed with a missing ActiveAnimations object at MLFunctions line 579. Temporarily exposing {XX,HE,1} while the original function builds its animations makes the Israeli flag appear at subtitle index 6, between FR and IT. The original data table has a gap at 8, so the new record is added beyond the highest numeric index, then removed even on errors.

The isolated scene 339 test used the original action IDs for language settings (53810), speech arrows (52137 and 52140), subtitle arrows (52143 and 52146), and OK (52132). The native arrows operate on distinct lists. HE is translated to the existing EN text slot only on confirmation. The voice prefix passes through unchanged. The Kitor preference file distinguishes HE and EN on profile load. See work/live/native-original.png, native-de-voice.png, candidate-2-he.png and native-english-hebrew.png.

## Two Hebrew subtitle positions in one patch

The game allocates one animation per flag object. After the original setup creates that animation, the candidate inserts a second HE position immediately after the first. The subtitle order is BG, DE, EN, ES, FR, HE (עברית), HE (עברית עם ניקוד מסייע), IT, PL, RU, TR. The voice list stays DE, EN, ES, IT. The original arrows move into and out of the pair. The step between positions 6 and 7 keeps the same flag and changes the label, ending the native move condition so the animation loop does not run twice. Preview does not alter gameplay. The original confirmation path persists the choice and passes the selected voice with EN text to Visionaire.

The two display forms are generated by niqqud.ts from the pointed sources. Plain removes combining marks while retaining letters, maqaf, punctuation and controls. The assisted form retains a subset of the original marks only when both the Hebrew spelling and English context match a reviewed reading. Examples include the tutorial's Ms. Hinkle (Tut_2_002 and Tut_2_005), the fishing sense of דיג in 106230, the remote control rather than a sign, and the character Goal rather than a generic objective. The name and term list comes from the recovered Chaos subtitle and lead glossaries. No marks are inferred. The list is conservative and does not claim an editorial pass over every ambiguity.

The subtitle and commentary renderer chooses between two logical string fields. Choices, menu text, credits, object labels and hints use the same two fields. The sign uses the recovered editable title-text.tsv, original hand-authored letter outlines and SHA-256-checked background plate. Both forms remove the marks from the greeting. Only the assisted form draws the three name contours on ד, פ and ו. Movies use the 42 local caption tracks and 470 timed cues from both resolutions. During Hebrew playback the game video subtitle language is switched to Hebrew while the native layer reads the timeline. Audio and video streams are not rewritten. Cue timing uses elapsed time from the movie file opening and may drift if playback pauses or stalls.

The two-position live run covered FR ↔ עברית ↔ עברית עם ניקוד מסייע ↔ IT with an unchanged English voice. The adjacent positions use the same physical Israeli flag and a distinct label above the native check mark (mode-plain.png, mode-partial.png). An early plain screenshot revealed that the original welcome sign had marks in the art. The replacement uses the existing private master and vector lettering rather than modifying any game background. The old screenshot mode-plain-menu.png predates that correction.

The builder produced 1,406 speech and commentary rows with at least one reading aid. The 470 cues include both resolutions, with 52 assisted variants. The verifier compares each form against its pointed input, checks the 19,701 catalog IDs, all archive references, both title variants and the movie cue timings. The gameplay comparison uses the tutorial name הינקל in text 106233. Automated results and gameplay evidence are separate.

### Matched gameplay and persistence

The live probe ran in a background window with Steam disabled, audio muted and the profile redirected to work/live/language-home. Native action 52132 confirmed PLAIN and HE in separate runs. After restart the selector restored position 6 (mode-plain-restart.png) or 7 (mode-partial-restart.png) respectively. English speech stayed selected. Both menu sign captures new-title-plain.png and new-title-partial.png use the revised plate. The paired scene 211 shots plain-106233.png and partial-106233.png show the same Rufus line. The name changes from הינקל to הִינקֶל. See plain-close.png and partial-close.png for detail. The original audio reference is Tut_2_005.opus. Audio playback was not assessed by ear.

Before UI conversion, the two-mode ZIP was 13,037,037 bytes and contained 1,925 PNGs. The legacy beta comparison was 68,766,574 bytes.

## UI font conversion

Both Hebrew modes use 1,632 catalog UI entries, 628 highlighted choice entries and 50 dynamic menu and selector entries. The Lua hooks reuse the original dialog area, row conditions, cursor position and menu coordinates. AppKit fits each label into its existing rectangle. The choice highlight follows the existing hover bounds. Scrolling credits follow the engine Y position with a 100,000-unit offset for the unsigned bridge. The renderer subtracts that offset before drawing.

The macOS installer uses work/font/patch.json and work/font.zip. All five sources are inside the archive. The only images in payload/kitor-he/sprites.bin are the two illustrated welcome signs, 2,328,579 bytes together. Their source is work/inputs/plate.png plus the editable lettering in title.ts and title-text.tsv. The builder reads the two beta Lua deltas for timing, masks and geometry. It does not need the original sprite payload or lettering cache. The root patch.json still describes the published beta, including its Windows sprite dependency. Preserve its payload and cloud copies.

Live movie captions remain unverified because the recap was locked on the fresh profile. No movie asset was changed. Previous gallery captures in .private/hebrew-gallery/chaos-on-deponia/ predate this UI conversion.

The UI build was checked on an isolated macOS copy at 1280×720. Both menus and the two selector captions rendered in scenes 176 and 339. The tutorial displayed a choice in scene 211. See work/live/ui-plain-menu.png, ui-partial-menu.png, ui-plain-selector.png, ui-partial-selector.png and ui-choices.png. Background mouse events highlighted Settings without activating it. Navigation used native actions, so a foreground click remains unverified. No full credits run was attempted.

The initial UI ZIP was 3,508,499 bytes, SHA-256 a38416a75542a8b9ef0e3d2118ce086dfeca77e437b4c257d2fd306ceb698c49. The prior two-mode build is saved under work/pre-ui/. Typechecking and all 25 tests passed. The package verifier reconstructed both Lua files and verified the five packaged sources.

## Dialogue selection fix

Visionaire computes the click target from its own left-aligned text. Previously the Hebrew labels extended to the right beyond the native target. In scene 211, a click at x=1200 on the first choice missed and x=630 on the second missed. At x=410 the engine accepted the choices. The native area moved from y=980 to 935 to 890 with one, two and three rows.

Both startup scripts now use a blank span between two unsupported glyphs to retain a selectable row. The existing 615 pause suffixes are unchanged across 628 choices. The overlay uses 45-pixel rows and fits the five longest labels to the 927-pixel span. Selection remains with the engine.

On an isolated profile using plain Hebrew, a click on Bozo opened dialog 629. With two choices, the QA harness positioned the cursor at (1310,958) and sent SDL mouse down and up. The first reply triggered lines 127343 and 127333. With three choices, (1160,958) selected the second reply and triggered 105366. See work/live/padded-choice.png, padded-1310.png and padded-1160-second.png. The cursor getter stayed at the previous position during synthetic movement, so these checks establish selection but do not verify physical mouse hover.

The renderer keeps a process-lifetime module reference because SDL tears down the window after Lua releases its libraries. An isolated menu quit exited with code 0. All 27 tests passed. The revised local ZIP is 3,502,369 bytes with SHA-256 2c59dae0cbe900c684b6e84bf5e6783b827cce44d25f3c382c4f06c80d7338fb. The previous build is in work/before-choice-fix/.

## Dialogue hover and cursor visibility

The native renderer reads the key window's mouse location in SDL view points on every draw. It accounts for letterboxing, scale and flipped coordinates. The Lua callback passes each visible row's origin and a stable key. The choice label turns gold inside its 927 by 45 rectangle. The engine still processes all clicks. The text layer leaves two transparent circles around the original animated cog cursor. This approximates its outline and can leave a small gap around the teeth. No shipping code moves or captures the pointer.

All 28 tests passed. An offscreen AppKit check with simulated window coordinates confirmed the two gold highlights, neutral state outside the rows and on focus loss, and reduced painted area under the cursor. Physical hover and cursor alignment still need visual confirmation in play. Avoid using shared pointer automation for this check.

The local ZIP is 3,504,566 bytes with SHA-256 14bd8341c26d4d57aafaf3c7f1724e8028e3b4c2cb498aea8e5459119ca6d43c. The previous click fix is preserved in work/pre-hover/.
