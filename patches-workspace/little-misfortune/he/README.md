# Little Misfortune Hebrew patch

Steam app 714120, build 4197939, macOS and Windows x86-64. The editable master is translation.he.tsv in logical order. See TRANSLATION.md for source and model provenance. See RENDERING.md for the isolated build and its limits.

From the repository root, with Bun, build the universal ZIP.

```sh
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches patches-workspace/little-misfortune/he/patch.json
```

Version 0.1.3 adds localized artwork and all 17 tutorial prompts. Kitor's patched launch selects עִבְרִית. Move one language slot forward for עברית. The selection lasts for the session. The standalone launch flags are -kitorHebrew and -kitorHebrewPlain. The handwritten material has no niqqud in either mode.

Install directly through Kitor's Steam downloader on macOS (depot 714123) or Windows (depot 714121), or select an existing Steam game directory or Mac app. Kitor checks the original Assembly-CSharp.dll hash and journals that file before applying the platform delta. The helper, text/font assets, localized artwork and Steam app ID file are created separately. Uninstall through Kitor to restore the DLL and remove only the created files. If the installation already contains a custom helper or Steam app ID file, use a clean supported installation.

Run `npm ci && npm run typecheck && npm test` in this directory with Node 26. To rebuild from owned data, use extract-source.ts on both resources.assets files and compare the JSON. Run build-atlas.ts with the work directory's atlas-final subdirectory and extracted JSON, using @napi-rs/canvas 1.2.1 and bidi-js 1.1.0. Follow RENDERING.md to compile the helper into final-build and run StageProbe for each original assembly, writing final-build/Assembly-CSharp.dll for macOS and win-build/Assembly-CSharp.dll for Windows.

Extract and rebuild the illustrated text from the original Windows Unity data:

```sh
node inspect-art.ts "$WINDOWS_ROOT/Little Misfortune_Data" "$WORK_DIR/art-inspection"
node build-art.ts "$WINDOWS_ROOT/Little Misfortune_Data" "$WORK_DIR/art-inspection" "$WORK_DIR/art-he"
node package.ts "$MAC_APP" "$WINDOWS_ROOT" "$WORK_DIR"
```

The editable Hebrew artwork catalog is artwork-text.ts. The 65 generated images retain their original sprite dimensions and pivot. The renderer selects Hebrew artwork when either Hebrew language is active and uses the game's original language sprites for other languages. The printed tutorial prompts and other static text are in rendering-probe.json and static-ui.json. Rebuild both ZIP variants and refresh registry and provenance hashes after review. No original game assemblies belong in the package.
