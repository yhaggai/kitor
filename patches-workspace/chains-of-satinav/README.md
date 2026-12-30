# The Dark Eye — Chains of Satinav

The [Hebrew catalog](he/translation-catalog.csv) is the editable source for Steam 203830 on macOS and Windows, build 17502313. Edit the Hebrew column in logical order with niqqud. Preserve keys, English, control tokens and numbers. The contribution index locks the Latin cipher, inscriptions and pauses.

The installed English Steam build mounts depot 203840 (manifest 618642905968125487) and depot 203841 (manifest 198013157173972459). Windows uses depot 203837 (manifest 8237730227075592017) and 203831 (manifest 324766622015422056). All 31 modified originals were independently matched on both platforms. The macOS installation root is `TheDarkEye Cos/Satinav.app`. The registry checks the original executable and archive. The candidate manifest pins the original and patched SHA-256 for each modified file.

## Build the local candidate

Use Node 24, Bun, FFmpeg, xdelta3 and macOS Arial. Use a pristine Steam installation at the standard location and the shared Kitor xdelta3 decoder at `patches-workspace/pajama/he/payload/xdelta3.exe`. Run from the repository root with a fresh temporary build directory.

```sh
cd patches-workspace/chains-of-satinav/he/renderer
npm ci
npm test
mkdir -p /tmp/satinav-build/resources/lua/1_Game
FONTCONFIG_FILE="$PWD/fonts.conf" node package-render.ts /tmp/satinav-build/resources
node video.ts
KITOR_SATINAV_WINDOWS_BASE="/path/to/depot_203831" node package.ts
cd ../../../..
bun kitor/tools/build_patch_packages.ts --universal --output patches-workspace/chains-of-satinav/he/dist patches-workspace/chains-of-satinav/he/patch.json
```

Compare the ZIP size and checksum with the local registry before installing. The package uses 8,717 generated sprites and 31 deltas. The builder checks each delta by decoding against the pristine source. Kitor's lifecycle restores affected files and removes generated sprites. The ZIP, generated inputs and original game files stay outside Git.

## Review limits

This preview uses the English language slot. It leaves 18 strings with inline variables in English. The video streams contain Hebrew ASS cues, but the game renderer previously displayed punctuation only. Full in-game playback, live Steam installation, Windows support, contribution submission and final editorial review are pending. Keep the patch unpublished until these checks pass.
