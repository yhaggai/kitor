# The Curse of Monkey Island — Hebrew development builds

Catalog 006. The regular game uses [AdventureBrew COMI 1.1](https://github.com/adventurebrew/scummworks/releases/tag/COMI-1.1). The [fan remaster](https://thecurseofmonkeyisland.com/) 2.5.5-alpha ships its own Hebrew dialogue and fonts. The HD artwork uses the community translation as its reference, with David Libre Bold under the included OFL and custom lettering.

Run from the repository root on macOS with Bun, 7-Zip, xdelta3, FFmpeg with libx264, and the standard macOS Arial and Times New Roman fonts. The HD builder needs the remaster's Game directory and a Hebrew copy of the regular game. The regular fetcher checks the upstream installer and original files before extracting resources and creating the ZIP. Neither builder runs the Windows installer.

```sh
bun patches-workspace/curse-of-monkey-island/he/fetch.ts "$MONKEY3" patches-workspace/curse-of-monkey-island/he/dist
npm ci --prefix patches-workspace/curse-of-monkey-island/he/hd
bun patches-workspace/curse-of-monkey-island/he/hd/build.ts "$HD_GAME" "$HEBREW_MONKEY3" patches-workspace/curse-of-monkey-island/he/hd/dist
```

Use empty output locations. For the Hebrew input, use a disposable copy of the English game patched with the regular ZIP. The HD directory contains game, hd and lang. On Mac it is inside Contents/Resources. Check the generated ZIP digests against the local-preview entries in the registry. Kitor uses the HD application root for the native engine, the artwork and the immutable language template. The running engine writes settings in a separate profile. Uninstall before updating the remaster because its updater replaces game files.

Both patches are development previews. The Windows HD layout and native Windows runtime need verification. The current Mac artwork is a candidate. Review the painted signs, inventory variants and opening in-game before releasing. Generated game assets and ZIPs are excluded from Git.

For the optional owned-copy test, set KITOR_COMI_FIXTURES to a directory containing the two unmodified game roots named curse-of-monkey-island and curse-of-monkey-island-hd. Set KITOR_COMI_PLATFORM=windows to exercise Windows paths with the original Mac game data. This uses the host decoder. Run `cargo test --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test comi` after hydrating existing build inputs. The test stages only affected originals and validates the round trip in temporary directories.

## Windows test kit

Extract the entire kit outside the game. The executable must be next to the classic and hd folders, each containing its own patch.json and payload. Close the game and its updater. From PowerShell in the extracted folder run

```powershell
.\comi_patch.exe install "C:\Games\The Curse of Monkey Island HD"
```

For classic, give the Steam installation folder or the folder containing COMI.LA0. For HD, use the complete installation with the included Hebrew language pack, scummvm.exe and Game folder. The bootstrap launcher alone is insufficient. The installer checks the edition, manifest and payloads and keeps recovery data under your user profile. Keep the printed commands for launch, verify and uninstall. Use the printed uninstall command before updating the game. Classic launch requires a Hebrew-capable ScummVM on PATH. HD uses the installed engine. The test kit has its own recovery records, so use it for both installation and removal.
