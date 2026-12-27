# Firewatch Hebrew beta

The Mac target is Steam app 383870, build 7926499, depot 383872, manifest 6083053279432066345. These identifiers come from the installed appmanifest_383870.acf. Kitor recognizes the installation folder and Firewatch.app using the original executable digest. The five original file digests in the Mac plan in patch.json restrict installation to the tested inputs.

Select עברית in the language menu. The patch uses the Spanish slot. Uninstall through Kitor to restore Spanish. Other locales retain their original tables. The language name is also a Unity resource path. The build rewrites all 105 matching globalgamemanagers entries and sorts the resource map with duplicate pointers preserved. Leaving the old path or appending unsorted entries causes an English fallback even with Hebrew selected.

## Translation

Edit the hebrew column of catalog.csv in logical reading order with full nikud. The ids column maps each entry to its Unity table and row in every locale containing that key. Preserve source identifiers, markup, numbers and line breaks. The glossary records names and voice choices. Check agreement-review.csv for unresolved speaker questions. preserved.csv lists exceptions such as key labels and credit names.

The build checks the source against 735 tables. It derives the game spelling with glyph.ts, retains selected pronunciation hints and writes visual glyph sequences into 105 tables. The editable CSV retains the original pointing. A vowel-presence check catches omitted pointing but cannot assess pronunciation.

## Rebuild from the repository root

Use Node 26.15.1 or later, .NET SDK 9, Bun, xdelta3, the workspace Noto Sans Hebrew font and license, and Kitor’s pinned decoder from the pajama patch inputs. Work from an unmodified Steam installation.

```sh
game="$HOME/Library/Application Support/Steam/steamapps/common/Firewatch"
he=patches-workspace/firewatch/he
npm ci --prefix "$he"
npm --prefix "$he" run typecheck
node "$he/extract.ts" "$game/Firewatch.app/Contents/Resources/Data/resources.assets" "$(mktemp -d)/source.csv"
node "$he/package.ts" "$game" "${KITOR_FIREWATCH_WINDOWS:?Set the Windows Steam root}"
KITOR_FIREWATCH_MAC="$game" KITOR_FIREWATCH_WINDOWS="$KITOR_FIREWATCH_WINDOWS" cargo test --release --locked --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test firewatch
```

The packager decodes each delta and checks its output hash before building the universal ZIP in dist. The lifecycle test uses a temporary library, runs two install and uninstall cycles, verifies original and installed hashes, and checks an unrelated save survives. For each platform whose Steam root is omitted, only the invalid installation case runs.

## Windows inputs

The Windows x64 depot 383871 uses manifest 4327494393378246115 on build 7926499. Kitor’s native Steam client downloaded and verified it. Set KITOR_FIREWATCH_WINDOWS to the folder containing Firewatch.exe and Firewatch_Data. The package builder checks the two launchers separately and verifies every decoded delta against its platform-specific output. This check does not establish Windows runtime compatibility.

## Library artwork

The official Steam capsule and unofficial Hebrew adaptation are recorded in assets/game-boxes/covers/firewatch/source.json. Both 600 × 900 WebP faces were inspected in GameBox, including the language toggle, rotation and zoom. The layered banner uses the Steam landscape with a separate logo per language. Its background moves at one quarter of the scrolling speed on supported browsers, with a static fallback for reduced motion.

## Checking voice and agreement

Run `node "$he/voices.ts" "$game/Firewatch.app/Contents/Resources/Data" /tmp/fw-voices 259:85 259:87` from the repository root to index Unity speech events and extract selected dialogue into a private listening folder. Use the first table ID from each catalog row. The Windows data root works the same way. Keep recordings and the generated index out of Git.

The extractor joins scene and exact caption to the Wwise event and voice path. The shipped dialogue uses the aoTuV 6.03 codebooks. Check the recording when the Unity speaker number and Wwise actor disagree. A choice can have a different caption from the recorded line. Read the scene's choiceText and SpeechToPlay together and check the triggering fact before deciding who is addressed. Record remaining uncertainties in agreement-review.csv.

## Kitor delivery and test status

The universal source ZIP uses version 0.1.0-beta.1. Kitor's download builder combines the two platform plans into the separate 0.1.0-beta.1-download1 release archive. Verify it with `KITOR_PACKAGE_GAMES=firewatch bun kitor/tools/build_download_packages.ts --output /tmp/firewatch-download` from the repository root. Register revised payloads and refresh the release checksum after any catalog change.

Mac runtime testing used a temporary Steam app copy. With Hebrew selected, all six main menu entries loaded in Hebrew on restart. Earlier builds failed when changing the language name without updating the sorted resource index. The latest agreement revisions still need an in-game pass. The Steam Windows files have been checked on macOS, with native Windows gameplay pending. Outstanding items include the full opening and save/load pass, remaining agreement questions, and inspection of baked texture text. Do not infer playthrough coverage from the table counts.

### Physical lettering proofs

Run `node lettering.ts /tmp/fw-art-proof` from this directory after npm ci.
The full-size transparent PNGs cover only the printed regions. The smaller
previews are for review. Brian’s ranger letter and the teens’ note use
catalog entries 353:531 and 353:625. The cave and research fence signs use
pointed source lines in lettering.ts. Check the address and statute in LTR.
The packager embeds 210 Hebrew lettering overlays in FirewatchHebrew.dll. The Unity language loader activates them for slot 4. Changing to another language restores the original material and sprite references. The reading UI uses its own table entries.

For an isolated Mac test, run build.ts on clean data first, then run artwork.ts with the same data and staging arguments plus --test. Copy both staged assemblies into the temporary patched app. Set FIREWATCH_ART_TEST to a scratch directory containing 210 upright PNGs exported by art-review.ts. Start the temporary app with Hebrew selected and isolated saves. Check for 210 PASS restored messages and inspect the 210 resulting *-unity.png files. This exercises the player on test materials and SpriteRenderers. Actual scene bindings still need gameplay verification. Never distribute the test assembly.

The artwork includes the trailhead board, its audio tour variant, the regional map, 31 direction signs, the trail closure, the cave and research fence signs, six Ron and Dave notes, Brian’s letter, the teens’ note and the firefighter letter. Keep original distances, arrows and units. The painted numbers take precedence over asset filenames. The build checks each overlay against the corresponding material or sprite and dimensions on each platform. Also included are journals, reports, evidence cards, eight cache maps, the handheld map, handwritten map labels, the fantasy map, book and comic covers, supply boxes and prop lettering. Some blurbs, reports and game statistics are condensed. Fine print, incidental handwriting, chart annotations and secondary labels still need review.

### Mac field check

With the 43-texture build, a player started New Game on Mac and reached the garage and forest trailhead. The isolated profile wrote saves. The runtime logged replacements for SignTrailClosed, TrailSign_HawksRestLeft03, TrailSign_LakeRight07mi and TrailSign_TowerUp8mi. The player's screenshot exposed a separate English board and map. The 46-texture build adds those assets and the audio-tour variant. Check the header, printed notices, place names, all eight cache numbers and the rotated trail labels at the board after restarting. Fine print on the bear poster and local emergency contact details remain in the source artwork.

The temporary test app used a local Intel SDL2 library in Contents/Frameworks/MonoEmbedRuntime/osx. This library is absent from both patch plans. The test log also recorded errors in vgTargetableManager.Register and vgPhysicsManager.GetPhysicsMask, and a Steamworks initialization error after returning to the menu. Compare with a clean installation before attributing those errors to the translation.

### Subtitle regression

The HUD contains a horizontal layout with separate speaker, colon and text objects. The adapter calls Subtitles.Apply after DisplaySubtitle sets both labels. Hebrew captions measure the actual TMP glyph advances and form lines starting at the right end of the visual string. The next non-Hebrew caption restores the original sibling order, wrapping and alignment.

For the Mac regression run build.ts with clean game data and a fresh staging directory, then run `node subtitle-fixture.test.ts "$stage"` and `node artwork.ts "$data" "$stage" --subtitle-test`. Use the staged assemblies only in an isolated patched test copy. Launch it with FIREWATCH_CAPTION_TEST set to the absolute path of the staged caption.txt. This verifies the 278:34 radio line from the compiled Spanish-slot table using Verlag-Bold SDF and the HUD layout parameters. Look for six PASS subtitle width messages and PASS subtitle restoration. The test exits automatically. The test harness constructs a layout in the player and does not exercise the story trigger.
