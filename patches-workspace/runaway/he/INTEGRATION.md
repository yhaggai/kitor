# Runaway — הרפתקה בדרכים

## Integration goal

Install the owned Windows Steam edition directly through Kitor on both macOS and Windows. Apply and remove the Hebrew overlay reversibly. Launch the matching Hebrew-capable ScummVM from Kitor, validate RTL and niqqud in both environments, and verify the library and details artwork. The integration is under review in a draft PR. The artwork is hosted on Cloudflare. No authenticated Steam CI runs or patch release are authorized.

## Verification gates

- [ ] Render the bilingual box and banner at library and detail sizes.
- [x] macOS Steam import, folder detection and repeat scanning on the owned edition.
- [ ] Validate patch installation, launch and rollback on macOS through Kitor.
- [ ] Verify native Windows playback.
- [x] Cross-compile the Windows x64 renderer and confirm Uniscribe imports.
- [ ] Validate patch installation, launch and rollback on Windows through Kitor.

Standalone macOS tests covered the Hebrew menu, chapter cards, choices, subtitles and persistence across restarts. Kitor launch is a separate verification gate.

## macOS Steam verification

On 2026-12-23 the live Kitor test downloaded app 7210 depot 7213 through the local Steam session, registered the managed game directory in a temporary database, detected its installation root and retained a single entry through two scans and a second install request. The test took 62.20 seconds. The temporary library used a canonical path to satisfy installation safety checks. Run from kitor/src-tauri with an entitled account and sufficient free disk space.

```sh
cargo test --locked --lib runaway_steam_download_and_register -- --ignored
```

All four artwork objects matched their local bytes on two public checks. Six transformed cover responses decoded successfully. The production manifests retained their previous entries. See assets/game-boxes/runaway-upload-verification.json.

## Game gallery

Nine screenshots were exported from actual Runaway windows in the Hebrew ScummVM build. The gallery includes two opening cinematic close-ups, the Chapter 2 and 6 title cards, a nighttime museum exterior, the laboratory conversation and its five choices, the oil well and the saloon. Some captures use isolated scene or inventory test hooks. The captions are in-game text. All nine hosted JPEGs were compared byte for byte with the exported files.

## Three text modes

The macOS test opened Options during chapter 5 and sent a right-arrow click through the game menu handler. Each of three fresh processes loaded the previous saved choice, then switched to the next language. The captured menu and chapter title showed unpointed Hebrew, English, and pointed Hebrew in sequence. The same overlay was used throughout. The last profile stored both Hebrew and pointed settings as true. Temporary input hooks were removed from the clean executable. Windows playback remains pending.
