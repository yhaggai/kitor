# Unavowed • הנסתרים

Kitor Hebrew beta for Steam app 336140, build 24559255. The macOS depot 336142 (manifest 3450911913828930184) and Windows depot 336141 (manifest 6129550974095151050) contain identical AGS data and settings. The installer requires the original files. It reconstructs ac2game.dat on macOS or unavowed.ags on Windows, updates acsetup.cfg, and installs both Hebrew.tra and HebrewPlain.tra alongside the font license.

Install one patch and choose **Language** in Kitor's Unavowed game details before launching. Hebrew with niqqud is the default. Hebrew without niqqud changes the dialogue and other translated text, while the two options share the pointed menu artwork. If the 0.1.0 patch with niqqud is installed, restore the game in Kitor first, then install 0.2.0.

Edit unavowed-contributions.csv, keeping IDs, source, voice cues, placeholders and niqqud intact. pointed.json is the reviewed reference for catalog validation. The 16,832 entries cover dialogue, choices, descriptions, labels and menu text. Some painted signs and the original logo remain in English. Gameplay has been sampled on macOS. Windows gameplay and a complete playthrough remain unverified.

## Build

From this directory on macOS with Node 24, the original Steam app in the default library and a verified Windows depot in WINDOWS_DEPOT, run

```sh
npm ci
mkdir -p evidence
npm run typecheck
npm test
npm run prepare:play
node package.ts "$WINDOWS_DEPOT"
cd ../../..
bun kitor/tools/build_patch_packages.ts patches-workspace/unavowed/he/patch.json --universal --output dist/patches
```

The local launchers share one isolated copy and save directory. Run `./play.command` for pointed Hebrew or `./play.command plain` for unpointed Hebrew. The generated font uses the repository’s Noto Sans Hebrew source from sq6/he/fonts under the SIL Open Font License. Keep original game data, saves and generated application bundles out of Git.

For the optional real-data lifecycle test, set UNAVOWED_MAC to the original Contents/Resources directory and UNAVOWED_WIN to the Windows depot. Run `cargo test --locked --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test unavowed` from the repository root. Only temporary copies are patched.

## Gallery

Captured in AGS 3.6.1.35 on macOS using the pointed build. The four frames show the rooftop ritual (room 4), Astor Place (19), the Brooklyn theater (29) and Sammy’s bar exterior (7). The subtitle and location text came directly from the game. The macOS title bar was excluded and the 16:9 frames exported at 1280 × 720. The content-addressed URLs are in kitor/src/data/game-captures.json.

## Steam detection

The macOS depot ships a steam_appid.txt containing 227000. The Mac layouts therefore check the SHA-256 of Contents/Info.plist, which identifies com.wormwoodstudios.unavowed. The Windows layout checks steam_appid.txt for 336140. The launch environment uses the actual Steam product 336140.
