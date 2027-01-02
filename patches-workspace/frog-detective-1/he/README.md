# Frog Detective 1 Hebrew beta

Steam app 963000, macOS depot 963002, build 20248634, manifest 6540629157091176691. The 0.1.6 text-only and 0.2.1 dubbed editions translate 1,036 dialogue entries, 169 other game strings and 12 shared marketing entries. Hebrew is selectable under Options → Language. The default title and toothpaste art use Hebrew in all languages. In the dubbed edition Kitor launches the Hebrew voice player automatically alongside game audio. The 13 ElevenLabs roles cover 947 spoken lines and one sigh. Cast.csv and Dubbing.csv document the voices and cue hashes.

Edit the Hebrew field in translation-catalog.csv in logical order with niqqud. Preserve stable IDs, tags and speaker keys. The builder checks the original game data and applies visual order at build time. See glossary.md, pronunciations.json and review.csv for the editorial decisions. Three Fresh X lines retain neutral phrasing pending stronger evidence.

## Build

From this directory use Node 26.15.1, npm and Bun. The original Steam game should be under the default macOS Steam library in Frog_Detective_1. The archive includes five binary deltas. The dubbed edition adds four voice files. Kitor verifies the original and patched bundle hashes before installation and keeps a rollback copy.

```sh
npm ci
npm run typecheck
npm test
bun ../../../kitor/tools/hydrate_patch_inputs.ts --manifest patch.osx.candidate.json
node build.ts
node title.ts
node wrapper.ts
node package.ts
python3 pack-voices.py /path/to/approved-recordings
clang++ -arch x86_64 -std=c++17 -fobjc-arc -dynamiclib Hebrew.mm -framework AppKit -o ../he-x-dub/dub/Hebrew.dylib
bun ../../../kitor/tools/build_patch_packages.ts --platform osx --output dist patch.osx.candidate.json
shasum -a 256 dist/frog-detective-1-he-0.1.6-osx.zip
bun ../../../kitor/tools/build_patch_packages.ts --platform osx --output ../he-x-dub/dist ../he-x-dub/patch.osx.candidate.json
```

The registry records the package hash. The macOS player uses the Intel Unity build and Rosetta on Apple Silicon. Use Options → Language → עברית for Hebrew text. The player matches visible text and speaker names, using the previous cue to resolve repeated lines. Full gameplay verification is pending.

## Windows x64

Steam app 963000, depot 963001, build 20248634, manifest 9150598021462795977.
Set `FROG_WINDOWS_ROOT` to the directory containing `The_Haunted_Island.exe` and
`FROG_WINDOWS_BUILD=20248634`. Use the same Node setup and run `node build.ts`,
`node title.ts`, `node wrapper.ts` and `node package.ts` from this folder.
The Windows text package modifies only the five Unity bundles.

For dubbing, hydrate the approved recordings from the adjacent `he-x-dub` folder's
macOS manifest. With Zig 0.14.1 available as `zig` or through `ZIG`, run
`python3 build-windows.py` from `../he-x-dub`. The player calls UnityMain from
the original UnityPlayer.dll and matches the rendered Hebrew speaker and subtitle
on the Unity message thread. The dubbed package replaces the executable under
its original name and creates two voice banks in FrogHebrew. Kitor restores
the original executable and removes the banks on uninstall.

To reproduce both ZIPs using the pinned inputs without rebuilding the launcher,
run the following from this folder.

```sh
bun ../../../kitor/tools/build_patch_packages.ts --platform windows --output dist patch.windows.candidate.json
bun ../../../kitor/tools/build_patch_packages.ts --platform windows --output ../he-x-dub/dist ../he-x-dub/patch.windows.candidate.json
```

With both ZIPs in place, run `cargo test --lib frog_windows_tests -- --include-ignored`
from `kitor/src-tauri` with `FROG_WINDOWS_ROOT` set. This exercises Kitor's Windows
file plans on temporary copies. A native Windows gameplay check is still needed.
