# OXENFREE · אוקסנפרי

Kitor 1.0.0 enables the game's existing Hebrew text on startup. English audio, fonts,
the original unpointed translation and native RTL handling stay intact. This is a
language unlock for the first game, Steam build 21724823. See [provenance](provenance.json)
for the exact Windows x64 and Intel macOS depots.

Quit the game before installing or removing the patch. Select the Windows folder
or OXENFREE.app in Kitor. The patch changes only Managed/Assembly-CSharp.dll
under the Unity data directory. Kitor validates its SHA-256, journals the original,
and reconstructs the result from the player's file. The ZIP includes no game assets.

Dialog's static constructor uses supportedLanguages index 21 (SystemLanguage.Hebrew).
SetTextLanguage still updates the current session and fires notifications, but skips
the text_language preference write. A different language selected during play
therefore lasts only until restart. Removing the patch restores the original DLL
and the game resumes using its own setting. A player who had already enabled Hebrew
outside Kitor will still have Hebrew after removal.

## Rebuild

Use Node 26.15.0. From this directory, with unmodified Steam installations, run

```sh
npm ci
npm run typecheck
node build.ts "$KITOR_OX_WIN" "$KITOR_OX_MAC"
```

KITOR_OX_WIN points to the folder containing OXENFREE.exe and KITOR_OX_MAC
to the app bundle itself. Export both for the owned-file checks. From the repo root run

```sh
bun kitor/tools/build_patch_packages.ts --check patches-workspace/oxenfree/he/patch.json
bun kitor/tools/build_patch_packages.ts --output dist/patches patches-workspace/oxenfree/he/patch.json
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches patches-workspace/oxenfree/he/patch.json
cargo test --locked --release --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test oxenfree
cargo test --locked --lib --manifest-path kitor/src-tauri/Cargo.toml oxenfree
bun test ./kitor/tools/oxenfree.test.ts
```

## Validation on macOS

Steam files for both platforms passed detection and selective install/uninstall
on disposable copies. The Mac Steam directory also passed the temporary database
scan, manual data-folder selection and duplicate scan check. The universal ZIP
was applied to a cloned app and the changed methods inspected. The original game
was observed using Hebrew via the saved preference before packaging. That session
logged a ForceUIUpdate exception on menu initialization and Steam errors outside
Steam. Check both during the packaged gameplay pass.

Pending before release are native Windows testing, patched gameplay on both systems,
subtitle timing and choice rendering, save/load, managed downloads in the desktop UI,
and release publication. The registry URL is reserved for the future release.
