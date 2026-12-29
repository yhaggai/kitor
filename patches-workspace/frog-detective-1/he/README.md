# Frog Detective 1 Hebrew beta

Steam app 963000, macOS depot 963002, build 20248634, manifest 6540629157091176691. The 0.1.6 beta translates 1,036 dialogue entries, 169 other game strings and 12 shared marketing entries. Hebrew is selectable under Options → Language. The default title and toothpaste art use Hebrew in all languages. The game retains its original audio.

Edit the Hebrew field in translation-catalog.csv in logical order with niqqud. Preserve stable IDs, tags and speaker keys. The builder checks the original game data and applies visual order at build time. See glossary.md, pronunciations.json and review.csv for the editorial decisions. Three Fresh X lines retain neutral phrasing pending stronger evidence.

## Build

From this directory use Node 26.15.1, npm and Bun. The original Steam game should be under the default macOS Steam library in Frog_Detective_1. The archive includes five binary deltas. Kitor verifies the original and patched bundle hashes before installation and keeps a rollback copy.

```sh
npm ci
npm run typecheck
npm test
bun ../../../kitor/tools/hydrate_patch_inputs.ts --manifest patch.osx.candidate.json
node build.ts
node title.ts
node wrapper.ts
node package.ts
bun ../../../kitor/tools/build_patch_packages.ts --platform osx --output dist patch.osx.candidate.json
shasum -a 256 dist/frog-detective-1-he-0.1.6-osx.zip
```

The expected SHA-256 is `ee7be9818d2975844dd4baa4ff06f8d1f6192ede8953468435ad5e3c249fcd6d`. The registered patch inputs include Playpen Sans Hebrew under the SIL Open Font License and the edited artwork. Generated files in stage/ include game data and belong outside version control.

## Distribution status

The direct Steam recipe is staged in steam_products.candidate.json. Steam identified the macOS depot but reported no connection to content servers. Windows depot 963001 also failed to download. Keep direct installation gated until the authenticated download, import and Hebrew launch pass. The registry entry is a debug-only beta with publication disabled.

The [capture notes](https://assets.kitor.click/screenshots/frog-detective-1/review-be5dfcc4d120.txt) describe the three verified gallery shots. The [asset verification record](../../../assets/game-banners/frog-detective-1-upload-verification.json) includes the public URLs, sizes and hashes.

## Windows candidate

Set FROG_WINDOWS_ROOT to the verified Windows depot root containing the executable and its matching Unity data directory. Set FROG_WINDOWS_BUILD to the verified Steam build ID. The same four Node build steps resolve the five assets from that edition's Addressables catalog and write separate Windows deltas, evidence and patch.windows.candidate.json. Pass that manifest to the shared package builder with --platform windows. Confirm the edition, runtime and launch in Windows before enabling the route or registering its deltas for publishing.

The Steam listing and the scoped Nintendo Switch collection rating are recorded in store-metadata.json. The metadata fields require the newer registry schema that supports Steam tags and age ratings.
