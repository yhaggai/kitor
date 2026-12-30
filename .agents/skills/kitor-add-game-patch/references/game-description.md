# Required game description

Every game in kitor/patches/registry.json needs its own entry in kitor/src/data/game-descriptions.he.json, keyed by scummvm_id. This includes discovery-only games, manual patches, unpublished previews and separate editions.

1. Check the exact edition against the publisher or official store page. Write a short, original Hebrew description of the premise and gameplay. Use the agreed character names. Avoid spoilers, unsupported claims and installation instructions.
2. Supply the equivalent English text in descriptionEn and record the sourceUrl. Follow the neighboring records for communityTranslation and any verified provenance. Keep the public synopsis separate from the patch description.
3. Run `bun run registry:validate` and `node kitor/tools/build-description-feed.ts` from the repository root. A missing, blank or invalid Hebrew or English description blocks onboarding. Use the game ID and language in the validation error to locate the field to correct.
4. Run `npm --prefix website run sync` and check the generated catalog entry and both language pages. Verify the desktop description feed uses the same game ID. Report publication separately from local verification.
