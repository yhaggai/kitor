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

## Managed installation checks

The macOS test imported the installed Steam copy into a fresh Kitor database and managed folder. It verified the launch executable under that folder, installed the beta, launched in Hebrew, then relaunched without a language argument. Unity reported Hebrew on both launches. Rollback restored all five original SHA-256 hashes. Separate checks rejected a wrong edition, each missing translation bundle and a Windows-only recipe on macOS.

To repeat the managed local import on macOS, build the ZIP in dist/ as above and run these commands from the repository root. The launch test uses the game's shared language preference.

```sh
export FROG_STEAM_ROOT="$HOME/Library/Application Support/Steam/steamapps/common/Frog_Detective_1"
export FROG_VERIFY_LAUNCH=1
cargo test --manifest-path kitor/src-tauri/Cargo.toml --lib frog_managed_local_import -- --ignored --nocapture
```

The live download tests use the same candidate recipe and a fresh managed library. Run frog_managed_download for the native Steam connection or frog_client_download for the installed Steam client. The native test waited on macOS Keychain. The Steam client recognized the 1,395-file macOS depot and failed before transferring any bytes. The Windows manifest request also failed. The public catalog remained at revision 6 during verification. Both direct-install routes require fresh download and runtime evidence before enabling publication.

The desktop patch service test uses a mock Tauri event runtime and a disposable copy of the Steam files. It installs and removes the preview twice, checking the beta label, library state, recorded version, Hebrew language and restoration of every required file. To run it with the same FROG_STEAM_ROOT, use `cargo test --manifest-path kitor/src-tauri/Cargo.toml --lib frog_desktop_patch_service -- --ignored`.

The signed refresh test uses a temporary key and local cache to exercise macOS capability selection, rollback rejection, mismatched app ID rejection and withdrawal. Run `cargo test --manifest-path kitor/src-tauri/Cargo.toml --lib frog_candidate_refresh`. This local test does not change the public signed catalog.
