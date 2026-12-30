# Chaos on Deponia Hebrew beta

Steam app 220740, macOS build 1499260. Depot 220751 manifest 971671553140176935 supplies game data. Depot 220752 manifest 5184475943799254717 supplies the runtime. The 351 files matched the Steam depot manifests. The registry pins the executable and data.vis. The patch also checks the original hashes of io.lua and voices_EN.lua.

The beta uses English audio and Hebrew text. The default Hebrew display includes the main menu sign, hints, dialogue, choices and interface labels. The package contains two append-only BSDIFF40 deltas and a sprite archive. The original game files and QA logs are excluded. Video subtitles and additional background lettering still require review. No gallery images are included.

Build from the repository root with Bun. The download builder hydrates the three inputs from the SHA-256-pinned R2 manifest.

```sh
KITOR_PACKAGE_GAMES=chaos-on-deponia bun kitor/tools/build_download_packages.ts
```

The download plan selects the macOS default edition. Windows and Linux require separate verification.
