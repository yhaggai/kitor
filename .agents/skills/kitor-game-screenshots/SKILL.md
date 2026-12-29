---

name: kitor-game-screenshots
description: Plan, capture and verify a curated gallery from a running Hebrew-localized Kitor game.
---

# Localized game screenshots

Read the [localization workflow](../hebrew-game-localization/SKILL.md) as a worker and follow [Kitor’s gallery conventions](../../../docs/game-gallery.md#in-game-captures). Use the lead’s edition, glossary and staging directory.

## Plan during translation

Inspect existing galleries, scene IDs, save points and available launch routes immediately. Ask the subtitle and asset workers for strong examples and readiness updates. Map each candidate to a scene, access route, expected wording or asset and the distinct detail it demonstrates. Coordinate live access with the lead and protect player saves.

## Capture and curate

The screenshot agent must take no screenshots, including test or provisional captures, until the lead confirms that BOTH completed translated assets and completed translated subtitles (all passes and QA) are integrated in the same verified playable build and supplies its build ID. Until then, plan only. Separate builds, partial translations and prototypes do not qualify. After confirmation, check the running build ID and capture actual frames from that build only. Wait for text reveal to finish. Preserve proportions and game context. Exclude test overlays, notifications, mockups and edited-in Hebrew.

Build a substantial set across distinct locations and interactions. Lead with an expressive scene with clearly readable Hebrew dialogue. Include varied speakers, choices, puzzles or useful UI where present, and show translated signs, documents or other assets in use. Include a main menu only when it adds meaningful localization evidence. Favor spoiler-light scenes. Compare candidates side by side at gallery and enlarged sizes. Drop near-duplicates, successive lines over the same composition, filler and illegible frames. Seek better scenes for gaps instead of padding a quota.

## Verify and hand off

Record build, platform, edition, scene or save route and source for each shot. Revisit each selected view in the integrated build. Check wording, niqqud, RTL, wrapping, clipping and artwork against the final output. Report defects to the responsible worker and lead, then recapture changed or unverifiable frames after fixes. If live capture or final verification is blocked, report missing coverage and keep provisional shots out of the verified set.

Return ordered JPEGs, hashes, evidence and staged entries for kitor/src/data/game-captures.json. Keep one gallery per stable ID and preserve existing approved entries. Provide accurate alt and altHe captions and a real sourceUrl for the review or documented capture notes. Flag missing provenance. Leave shared edits and publication to the lead.

For authorized publication, the lead uses the documented immutable R2 keys, checks public bytes against SHA-256 before referencing them and keeps binaries out of the app. Otherwise retain staged files and mark hosting pending. Run the gallery guide’s applicable tests and inspect the integrated gallery in library, discovery and website views, including enlarged images and bilingual captions. Report any untested views.
