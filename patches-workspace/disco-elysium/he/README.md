# Disco Elysium Hebrew patch

Kitor downloads the ZIP listed in its registry and applies five binary deltas. The installer verifies the original Steam files and backs up only the files it changes. Uninstall restores those files from the journal. Select HEBREW in the game's language settings to activate Hebrew.

Edit the `hebrew` column in `translations.csv` for dialogue and interface text. Keep the keys, English source and formatting tokens intact. The catalog combines the dialogue snapshot at `6b71fce` with the interface translations used by the current patch. The package uses the original game's RTL renderer. The Hebrew and Greek atlas additions use Assistant and Noto Sans under the SIL Open Font License. The notices are in `licenses/`.

The Hebrew slot uses the game's Arabic RTL layout. Unfinished entries display the English source. Interface textures use Hebrew artwork where available and the shipped English artwork for labels that still need localization. Each build reopens the compiled text tables and rejects Arabic in displayed values.

## Build from owned Steam data

Use Node.js 24.2 or newer with npm. Run these commands from this directory. The TypeScript tools read and write Unity bundles, render Hebrew text, and verify each BSDIFF40 delta against its compiled file.

```sh
npm ci
npm run typecheck
npm test
node text_pipeline.ts extract --data PATH_TO_MAC_DATA
node text_pipeline.ts validate
node build_package.ts --mac PATH_TO_ORIGINAL_DISCO_APP --windows PATH_TO_WINDOWS_DEPOT
```

The builder checks both inputs against the supported original file hashes before writing any patch files. For a single-platform candidate, pass the matching source path and `--output` pointing to a separate staging directory. Keep owned game data and the generated source index out of Git.
