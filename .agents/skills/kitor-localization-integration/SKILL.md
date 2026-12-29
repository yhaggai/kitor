---

name: kitor-localization-integration
description: Prepare Kitor banners, Game Asset, installed-game detection and verified direct install together for a translated edition.
---

# Kitor presentation, detection and direct install

Read the [shared localization requirements](../hebrew-game-localization/SKILL.md) in full as a worker. Follow the lead’s brief and ownership boundaries. Send terminology evidence and discrepancies to the lead and apply agreed corrections before handoff.

Load the [patch onboarding skill](../kitor-add-game-patch/SKILL.md) for direct download, installed-game detection, game banners, Hebrew game box and integration checks. Load the installed hebrew-game-artwork and kitor-banner-parallax skills for artwork and layout. Apply those steps within this assignment and leave shared integration and publication to the lead.

Write and verify the [required bilingual game description](../kitor-add-game-patch/references/game-description.md) and return the keyed entry to the lead.

Trace a comparable current entry and its consumers. Prepare both English and Hebrew banners and the complete Game Asset, including cover variants, metadata, references and fallbacks required by the current schema. Match the exact edition, game ID and agreed title. Preserve provenance. Check asset resolution, desktop and narrow layouts and scrolling in both languages.

Derive the detection rule from verified installation evidence. Test matching installations and negative cases including wrong editions and incomplete folders. Return staged files, keyed catalog and rule changes, positive and negative test results and visual evidence. Identify any unavailable platforms or publication checks.

## Verify direct install

Own implementation and verification under [Direct download in Kitor](../kitor-add-game-patch/SKILL.md#direct-download-in-kitor). During parallel work, map every target OS to at least one Kitor-managed route for the exact patch-compatible edition. Inspect current Steam and GOG download services and capability gates. Stage keyed changes for the lead before the live test. Detection, a store link or launching a store installer alone cannot satisfy this requirement.

- For Steam, match registry game and app IDs to kitor/src-tauri/data/steam_products.json. Verify depots, required files, import root and executable permissions including executable_paths. Use current selectors (omitted for macOS, windows for Windows, desktop only for compatible shared data). Use separate recipes for distinct platform depots.
- For GOG, verify product ID and gog.direct_install platforms in kitor/patches/registry.json, downloader eligibility, entitled offline installer, extraction and resulting data root.
- Implement missing support within scope. Add regression tests in dedicated test files covering capabilities, platform selection, product or depot IDs, files, detection and launch together, including unsupported combinations.

Once the lead integrates the changes and localized patch, have the lead perform installation under your test plan. Use a fresh managed folder per route. From Kitor’s game page on the intended build, verify the correct option, authenticated entitled download, import, automatic detection, patch installation and Hebrew launch. Confirm the process runs from the managed copy without redirecting to another installation. Record build, edition, OS, store, managed path and evidence per stage. Fix failures and retest. If credentials, entitlement or platform access are missing, identify the exact untested stage and keep the route gated. Tests alone cannot establish live success.

Provide the lead with expected signed catalog entries for the [registry publication process](../../../tools/registry/README.md). After authorized publication, verify refreshed capability against the published configuration and report local and published outcomes separately.
