# Mac prototype verification

The isolated Steam 243200 Mac test used a windowed, muted profile and the original English voice script checked by runtime-builder.ts. The six-key prototype is for local QA only. It replaces the English display slot with spaces and overlays pre-shaped Hebrew using the native view. Only use on a disposable app. Changing the asset directory requires rebuilding.

Run from this folder with Node 26 and the macOS toolchain. Supply a fresh output directory, expanded runtime inventory and the test app's Resources directory.

```sh
node render.ts "$originalLua" "$inventory" translation-catalog.csv "$output" "$resources" --qa
```

The live debug1 run attached successfully and read back all six replacements. Wait for sys_game_start after the logo movie. The earlier blank frame alone did not establish a renderer failure. Rows 1635 and 1628 appeared centered in Hebrew with niqqud. New Game entered sys_core then 1000. Opening events 71761 through 71764 fired in that order. The overlay displayed rows 535337 and 535353. Visual inspection of 535353 confirmed a single unobstructed line, attached vowels, comma and leftmost ellipsis. No audible timing or voice assessment in this session.

Tested SHA-256 values

- voices_EN.lua fa47fbca92802a9b9e169e3a09f1dfa706dd7a97cdc4e9fb0b0ef67c226ffcca
- rows.so 5b65a56aecc4641bbacc45b913e904a3781376e54cc42720c9746127ba2c086a

A rebuild using the full recovered catalog restricted to the same six keys reproduced all textures and the module byte for byte. The QA Lua matched after normalizing the trace filename. This is not a release build. Full coverage, native styling and position, other languages, Windows, installation, rollback and gallery remain open.

Review queue field nearbyInExport records adjacent inventory entries with the same scene hint. These are leads for locating a conversation. Branch order and speaker identity still require in-game and audio checks.

## Expanded Mac build full3

This supersedes the prototype restriction above. Build from a new directory with the same arguments and use a minimal fontconfig file for the bundled Sharp stack, with a writable cache and no system fallback list. Selected font file is the macOS supplemental Times New Roman. The resources argument is retained for compatibility. The Lua now resolves its module from the executable and assets from Resources. Verify using the same input paths.

```sh
node verify-runtime.ts "$originalLua" "$inventory" translation-catalog.csv "$output"
```

The original script prefix was byte-identical. Offline verification checked the catalog against the embedded changes, lookup table and actual decoded textures. The 11,112 edited text IDs map to 11,107 slots with 6,493 distinct images plus two Settings labels. Matching copies of an event share a label only when English and pointed Hebrew agree. Unresolved entries retain the original. Names 72608 and 75600 collide at runtime on different lines. The three unnamed entries 75625 through 75627 still need a reliable discriminator. Other interface surfaces, dynamic values, choices and films are outside this build.

- Lua SHA-256 b5e98afc0ea9691ae5ecb81b26d065003354f5cf09e527306eefe4614629a645
- Asset directory digest from verify-runtime.ts 124add9d6b2fb6a848eae5cef90772c6365a4a6a5a3cb8b9f0e72a68fb46895a

In the disposable Mac run the engine read back 11,107 edits and attached the module. sys_game_start issued both button events. Main Menu opened sys_main_menu and dispatched 12518, 618, 619, 75653, 621, 623 and 622 to SDLView. Settings opened sys_options, which displayed both picker labels. Clicking English produced switch=true, Hebrew=false and an English preference file. This is event evidence only. Steam API initialization failed outside Steam. The QA flag skips stock language selection and the preference currently lives under staged Resources. Confirm a user-writable managed location and signed-bundle behavior before shipping.

## Choice build full4

A separate build added choice integration. It dispatched no live events during offline testing. All 487 chapter keys were loaded. The deliberately empty choice/2/D212/MC6/01 has no image. The other 486 images decoded and passed dimension and source mapping checks. The hook resolves visible answers by table identity, including the exit entry. It leaves the original caption in place if the expected source does not match. Simulated tests cover reordered answers with identical English, filtered options, exit removal and other languages. Confirm the real setup_choices callback, slot keys, highlights, branch transitions and anchors in each chapter before sign-off.

- Lua SHA-256 8f5d20d2bcc7d4a7b894b36f046421b6d005327c7f60fee925e4795d14fd6f24
- Asset directory digest 8cc6712c16341982bdbbac41c9a7464c179961c0496f6d9e46058ea63a0bb549

## Dynamic text build full5

The offline build verifies 374 distinct localization keys and 405 additional images. These cover 108 journal lines, 204 hints, 31 achievement titles and 31 descriptions, with a further 31 paired cards. Exact-value lookups are restricted to the relevant field family. The build rejects inconsistent drafts for repeated English values. The resolver does not change game variables. Unrecognized text and mismatched title and description pairs retain native rendering. Simulated tests passed. Inspect real hint changes, long journal entries, notification placement and the nine achievement slots in the game before release.

- Lua SHA-256 04a9ddf27478c6bbc375c8bc1835ca3db2fa2e12bc23efa68f7b15c2053fc922
- Asset directory digest 5717122f5a5a1d92da191c25ea8948d07386032191d1447e78b87b08c0271502

### Preference restart on full3

After the prior Hebrew to English selection, a new process read English and logged 11,107 targets with Hebrew disabled. The title and main menu scenes were reached with no Hebrew menu dispatches. Settings displayed both selectors. Clicking Hebrew wrote Hebrew to the preference file and returned a successful switch result. Escape did not produce a confirmed scene transition. The session was closed before the full3 test files were restored. Retain the two traces separately. This verifies preference persistence through restart for English and the reverse write, without claiming visual verification of the refreshed menu.

## Identity, settings and item builds full7 and full8

Four mismatched event names use reversible names while Hebrew is enabled. This separates the two lines sharing ID 72608 and gives three nameless fairy-water lines stable event names. Full7 verified 11,123 event records, including all 11,108 translated sound-linked records. The previous five unresolved speech records now have mappings. The general Settings labels and stale-tab cleanup have simulated coverage. Independent full6 and full7 asset digests matched, with a Lua change between the runs. Confirm name changes against the real player, especially after save and reload.

Full8 added 1,523 object and character labels by parent table and object ID. Its simulated transfer test exercises holding a hovered item, simultaneous target and held labels, swapping them, and disabling Hebrew. Offline verification matched 12,646 records to 12,641 slots and the full parent mapping. The asset directory digest is 5624afa9858cad0b79dcbc41f057396b98fb2a32d5311b286395c604f3c61387. These counts do not establish visual coverage.

## Mac panel build full9

The build verified 12,802 direct records and 12,797 unique slots. Of these records, 11,108 have a speech path, 1,523 use parent identity, and 171 are interface or other unvoiced actions. This includes 141 dynamically positioned panels and a fifth temporary object name for the second Savegames record. The renderer preserves volume percentages, the game version and line break controls. Credits use the game scroll position. Verify the actual scroll origin, long names, controller prompts, mixed Hebrew and numbers, and clipping in all Settings tabs.

374 further keys are resolved from game values. The remaining three drafts are alternate academy language rows 539565, 559799 and 559816. They share IDs with the primary voiced actions. They remain unchanged pending verification of which branch displays them. The 486 nonempty choices and 405 dynamic images passed offline checks. This is a Mac test build. Cinematic playback and patch integration are separate.

- Lua SHA-256 4fe7c990f67b5bb4ff8358aec1191b16e72f3ab70fd212835c845a0d21c0f034
- Asset directory digest a227eea0cc1e326e97750f57804b8db5ffc999c1e4640f22026c8802ae34515e

## Deduplicated Mac trial12

The renderer keeps logical image IDs for placement, visibility and event dispatch. The native module resolves the file through images.json. The build reuses rendered signatures and consolidates identical PNG bytes across all image families. The verifier checked all 13,696 IDs against full11 and found 7,774 distinct files, saving 48,043,171 bytes. The trial12 installer restored trial11 first and verified 23 replacements and 7,777 assets. Build ID 73ee116221fffdb6f4d212154c7d3bcc0eb1f8b36532bd2e0406906d5ee01fcc.

## Settings and cinematic diagnostics

The isolated Mac test used temporary scene and action triggers and a logging variant of the native module. The Settings scene dispatched rows 5221, 5228 and 5235. Their left edges were 1024, 870 and 838 with right edges at 1160. The previous checkbox column ended around x=768 on the 1920 reference canvas. The game opened video.vv032 using the stock action 42771. The selector retained English audio and cleared native subtitles. All eight timed Hebrew strings matched the verified timeline. The native caption view received them between zero and 50 ms after their target times relative to the detected movie start. The window capture failed. These measurements verify the overlay calls and geometry. Visual verification of the final composite and other movies remains open.

Restored both diagnostic files and verified all 23 replacements and 7,777 assets against trial12. No gallery captures.
