# Chaos on Deponia Hebrew beta

Steam app 220740, build 1499260. Windows depot 220741 manifest 3657807928439414344 supplies game data and depot 220742 manifest 6763240825786227064 supplies the runtime. macOS depot 220751 manifest 971671553140176935 supplies game data and depot 220752 manifest 5184475943799254717 supplies the runtime. The Windows and macOS `lua/io.lua`, `lua/voices_EN.lua` and `data.vis` files matched byte for byte. The registry pins each platform executable and `data.vis`. The patch also checks the original hashes of `io.lua` and `voices_EN.lua`.

The beta uses English audio and Hebrew text. The default Hebrew display includes the main menu sign, hints, dialogue, choices and interface labels. The package contains two append-only BSDIFF40 deltas and a sprite archive. Windows installs those files at the game root. macOS installs them under `Deponia2.app/Contents/Resources`. The original game files and QA logs are excluded. Video subtitles and additional background lettering still require review. No gallery images are included.

Edit the Hebrew column in [translation-catalog.csv](translation-catalog.csv). Keep the `key,english,hebrew` header, stable Visionaire IDs, English source text and control tokens such as `<pa>`, `<br/>` and `{*}`. Hebrew stays in logical reading order, including niqqud. The catalog has 19,701 mapped rows.

Sprite and Lua rebuilds still need a supported Steam copy of the game and a local work directory. Set `KITOR_CHAOS_WORK` to that directory, or use the ignored `work/` folder beside these sources. Generated sprites, deltas, original extracts and QA logs stay out of Git.

```sh
npm ci
npm run typecheck
npm test
```

The download builder hydrates the packaged inputs from the SHA-256-pinned R2 manifest. From the repository root:

```sh
KITOR_PACKAGE_GAMES=chaos-on-deponia bun kitor/tools/build_download_packages.ts
```

The download plan selects the Windows and macOS default editions. Linux still requires separate verification.

## Local macOS font candidate

The candidate targets Steam 220740, macOS x86_64. The Windows package and published beta keep their existing sprite renderer. Use Node 26.15.1, Xcode command-line tools, bspatch, bzip2, zip and unzip. Run from this directory with the beta.4 Lua deltas available locally. The macOS builder does not need the beta sprite payload. Place the original font-map.tsv and role-links.tsv extracts in the ignored work directory. Set SOURCE to the pristine depot 220751 Deponia2.app/Contents/Resources directory.

```sh
npm ci
npm run typecheck
npm test
node candidate.ts "$SOURCE"
node verify-font.ts
node package-local.ts "$SOURCE"
```

In the game's subtitle carousel, the two adjacent Israeli flags appear between French and Italian. Choose **עברית** for unpointed Hebrew or **עברית עם ניקוד מסייע** for occasional reading aids. Use the original OK button to confirm. Both positions use the same patch. The game stores the chosen voice separately. The file kitor-text-language in the staged Resources directory holds PLAIN, HE or EN. An existing HE preference opens the assisted position.

Keep the pointed translation-catalog.csv as the source for speech, choices and interface strings. The builder also reads the editable title-text.tsv, the private work/inputs/plate.png sign master, private menu sources work/inputs/tips.tsv and dynamic-extra.tsv, plus work/inputs/tracks.tsv and matching source/ and he/ ASS files for movies. These are the recovered Chaos inputs. Do not edit the generated strings.json or PNGs. The two display forms derive from the same authored strings. The local candidate keeps the original title artwork, English speech references and pause tokens.

Use work/candidate only as a Resources overlay on a disposable combined depot copy. It includes original game Lua and must remain private. The local patch is work/font.zip. Only the two illustrated welcome signs use sprites. All labels and hover states use AppKit. The packaging script reopens both append-only deltas against the pristine files. Nothing is registered or uploaded. See [renderer notes](RENDERER-NOTES.md) for QA and limitations.
