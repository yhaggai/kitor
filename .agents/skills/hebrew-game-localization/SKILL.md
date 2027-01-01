---

name: hebrew-game-localization
description: Translate or revise a video game's text and embedded artwork into Hebrew, build a speaker and mood glossary, and verify the localization in the game's renderer. Use for Hebrew game patches, dialogue editing, and RTL or missing-glyph issues.
---

# Hebrew game localization

For Visionaire Studio games, read the [Visionaire Hebrew localization skill](../visionaire-hebrew-localization/SKILL.md) before choosing a renderer or generating dialogue images.

Match the requested scope. A glossary review can end with editorial changes. A playable patch needs a verified build and a reversible install.

## Testing model

Use ChatGPT Sol for all localization testing, including automated checks, visual QA and live gameplay in the localized build. Assign Sol to every agent that runs or reviews tests. Do not use Astra for testing. If Sol is unavailable, report the affected checks as blocked and wait for Sol.

## Parallel Kitor translation

For a full Kitor game translation, the lead owns discovery, terminology, integration and final verification. Keep narrower requests scoped. Workers reading this file inherit its quality requirements and never dispatch more agents.

During discovery, identify the edition, pristine inputs, launch route and how to modify and reopen the game safely. Prepare a shared brief as you go with the game ID, paths, existing glossary and pronunciation dictionary, known title and terms, uncertainties, build instructions and separate staging directories.

As soon as opening and modifying the game is understood, launch exactly four distinct agents concurrently. Issue all four launches before waiting for any result. Send each the brief and require it to open and follow its linked skill first. Do not delay dispatch for a completed glossary, full extraction, renderer prototypes or another agent’s output.

1. [In-game assets](../hebrew-game-assets/SKILL.md) owns non-dialogue UI, textures, signs, manuscripts and other embedded artwork.
2. [Full subtitles](../hebrew-game-subtitles/SKILL.md) owns all dialogue, captions, choices, speaker keys, editorial passes and subtitle QA, including dialogue embedded in images.
3. [Kitor presentation, detection and direct install](../kitor-localization-integration/SKILL.md) owns the [required game description](../kitor-add-game-patch/references/game-description.md), both banners, the Game Asset, the detection rule and verified Kitor direct install on each target desktop platform.
4. [Localized screenshots](../kitor-game-screenshots/SKILL.md) owns shot planning, live capture, curation and staged gallery entries. Plan immediately alongside translation. The screenshot agent must take no screenshots, including test or provisional captures, until the lead confirms that BOTH completed translated assets and completed translated subtitles (all passes and QA) are integrated in the same verified playable build and supplies its build ID. Earlier renderer QA belongs to the lead and translation workers.

The subtitle agent supplies wording for dialogue images and the asset agent edits their pixels. Workers write only their assigned sources and staged outputs. For mixed tables, shared registries or bundles, return keyed changes to the lead. Only the lead merges shared files, edits common build and renderer code, installs or packages the combined result. Coordinate exclusive access to a live game. Run the menu and subtitle prototypes below immediately with the workers before scaling affected text. Continue independent work during checks.

The lead maintains the complete canonical glossary and pronunciation dictionary. Collect evidence and proposed additions from all four, resolve conflicts against the source, broadcast revisions promptly and require affected workers to recheck earlier output. Each worker returns paths, coverage, checks, evidence and remaining issues. Review matching dialogue and artwork together for names, puzzle clues and selective niqqud. Keep fully pointed sources separate from display rules. Integrate available outputs without waiting for final screenshots. Follow all four through completion, returning defects to their owners.

Merge by stable ID against pristine inputs, reconcile terms across all surfaces and check for gaps, collisions and unintended changes. Merge the third agent’s staged install changes before its live test. Rebuild and reopen the combined artifact. Confirm playability and both completed translations before releasing the screenshot agent to capture. Have the screenshot worker verify every selection against it and recapture discrepancies. Review the final set and merge verified gallery entries within the authorized scope. Repeat the renderer, language switching, rollback and beta contribution checks below as applicable. Verify the Hebrew and English descriptions, both banners, Game Asset and detection in Kitor against the same edition and run the applicable [patch integration checks](../kitor-add-game-patch/SKILL.md#build-integrate-and-test). Require the third agent’s [direct-install evidence](../kitor-localization-integration/SKILL.md#verify-direct-install) per OS and store route. Coordinate its fresh managed install test on the integrated build. Verify capability regression results and the full in-app download through Hebrew launch. Keep unverified routes gated and onboarding incomplete for missing required routes. After authorized merge and publication, confirm the higher signed catalog revision and recheck capability after refresh. Report pending publication separately. Report each worker’s results and combined verification separately. Keep blocked or unverified requirements explicit and never declare full completion with missing work.

## Cloudflare asset publication

For a full Kitor onboarding, the lead owns the upload and verification of every required asset. Collect the English and Hebrew covers, flat banners, layered backgrounds and logos, curated screenshots and their capture notes, and all generated patch build inputs. Follow the [patch onboarding guide](../kitor-add-game-patch/SKILL.md) and [gallery guide](../../../docs/game-gallery.md#in-game-captures). Use immutable content-addressed keys in Cloudflare R2 bucket `kitor-assets` and register generated patch inputs with `register_patch_inputs.ts`. Keep private game files, credentials and QA copies out of uploads.

Fetch each original from `https://assets.kitor.click` and compare its byte length and SHA-256 with the staged file. Check the cover transformations, hosted manifests and screenshot attribution. Record the verified URLs and hashes, then update the catalogs and test the rendered assets in Kitor and on the website. Rebuild the patch from hydrated inputs in a clean checkout. If publication is unavailable, retain the staged assets and list the missing uploads or checks. Require verified hosting before declaring onboarding complete.

## Translation tools

Do not use Python for localization work, including one-off commands. Use strict TypeScript on Node.js for scripts that extract, edit, validate or package translations. Port any required steps from legacy Python or JavaScript scripts to TypeScript before running them. Pin dependencies with a lockfile, document the Node version, run npm ci and npm run typecheck in the patch workspace, then regenerate and compare coverage, rendered output and package hashes.

## Start from the game's evidence

Identify the build, text storage and active language slot. Keep an untouched source and inventory tables by stable entry ID. Preserve duplicate English strings under separate IDs. Look for shared key tables, scene names and speaker IDs before translating dialogue. A displayed label can hide an identity, and a phone or TV can carry several voices.

### Windows Steam fingerprints

Whenever a localization needs Windows detection or patch compatibility fingerprints, including for publication, look up the exact edition on [SteamDB](https://steamdb.info/). Use its depot and manifest listings to identify the Windows executable, shared data and language files. Check the public branch and build ID. SteamDB supplies metadata. Fetch the relevant depots through the user's authenticated Steam client for an owned game, following the [Steam Windows download skill](../steam-windows-download-macos/SKILL.md) on macOS. Reuse a verified local copy when available.

Wait for each download to finish before hashing. Compute SHA-256 from pristine files and record their relative paths, app ID, build ID, depot and manifest IDs, and the evidence source. Verify the Windows files independently even when their names match macOS files. Use those hashes in the detection rules and supported build records. Publish the fingerprint metadata and permitted patch assets only. Keep original game files local. A depot download establishes file evidence, while launch and patch compatibility require separate testing.

## Onboard a new translation as beta

When adding a Hebrew translation created from scratch, set `translation_beta` to `true` on the game's entry in `kitor/patches/registry.json` and enable contributions in Kitor as part of the same onboarding.

Follow the [contributor CSV instructions](../kitor-add-game-patch/SKILL.md#contributor-csv-for-beta-translations) to make an editable CSV the patch builder's source of truth and register it in `kitor/contribution-catalogs.json`. Before calling onboarding complete, verify that Kitor shows the beta label, opens the editor, and can submit a representative edit through the contribution Worker. Verify that the builder consumes the edited catalog.

## Make Hebrew selectable

Expose Hebrew by name in the game's language picker whenever possible. Prefer a dedicated Hebrew entry and keep the original languages available. If the game has a fixed list, identify the actual language slots from the shipped data, preserve a working English option, and document any slot that Hebrew replaces. Check whether subtitle, interface and speech selectors share labels. Keep the scope clear so a subtitle patch does not imply Hebrew voice acting. Verify the visible label, selection persistence after restart, Hebrew dialogue and switching back to English in-game.

## Check built-in RTL support first

Before adding manual text reversal, visual-order conversion, or custom reveal logic, inspect the game's existing RTL support. Look for shipped Arabic or Hebrew language settings, font-set direction flags, RTL libraries, localized layouts, and the dialogue renderer's reveal path. Prefer reusing the native path with Hebrew fonts and logical-order text when it works.

Test the complete path in an isolated build, not just a renderer toggle. Verify final appearance and progressive character/word reveal separately, including wrapped lines, punctuation, numbers, Latin runs, rich text, timing tokens, choices, and switching back to an LTR language. Check nikud and custom atlas glyphs: private-use symbols may need decoding before native bidi processing and re-encoding afterwards. Avoid combining native RTL with already reversed text. Scope changes to the verified components; static screens may use a different layout path.

Use a manual workaround only for a demonstrated gap in the native support, and record the evidence and remaining limitations. Keep editable translations in logical order and put any necessary conversion in the build or rendering layer.

For Jenny LeClue, read [the native RTL implementation notes](../../../patches-workspace/jenny-leclue/he/NATIVE-RTL.md) before changing dialogue direction. Its dialogue, choices, menus, and classroom typewriter reuse native Arabic RTL processing with a nikud adapter. Other static screens and manuscript layouts retain separate handling; do not globally enable RTL on still-reversed text.

## Establish the voices

When translating recurring names or terms, consult the [dubbing QA glossary](../hebrew-game-dubbing/references/pronunciation.md#qa-glossary) for prior identities and meanings. Match the same game and sense against the project's canonical glossary. Carry the display spelling into the translation and reserve pronunciation variants for dubbing.

Maintain a glossary with the English label, canonical Hebrew name, aliases, grammatical gender, pronouns, forms of address and the source that establishes them. Distinguish speaker, addressee and third-person subject. If a name or role leaves gender unresolved, use natural unmarked wording such as ״אפשר לעזור?״. Preserve what the player knows at that scene.

Give each recurring speaker a short voice note grounded in their lines. Record how the mood changes between scenes and how to express it in Hebrew through vocabulary, rhythm, pauses or interruptions. Read both sides of an exchange together. In a car argument, Alice telling Eddie ״תעצור״ and Eddie telling Alice ״תירגעי״ require different agreement even when their lines occur in the same table.

## Persistent subtitle review queue

Keep a separate persistent review queue in the localization workspace across batches, passes and sessions. Flag unclear gender or number (singular/plural), unclear meaning or tone, ambiguous jokes or idioms, and mismatches with spoken dialogue. Record each stable dialogue ID separately, even for repeated text. Include the source line, current Hebrew draft, surrounding exchange, scene or branch if known, issue and question to resolve. For agreement, identify the uncertain speaker, addressee or third-person referent. For a mismatch, note how the spoken line differs from the text.

Review the original voice acting for the line and the surrounding exchange first. Listen for names, replies, delivery, emphasis and pauses. Check who speaks, who is addressed, whether one person or a group is meant, and how the setup and response affect interpretation. If audio is unavailable or inconclusive, run the game when possible and reach the matching scene or branch. Use who is present, who responds and what happens on screen to resolve the question. Check that the Hebrew subtitle fits the exchange.

Close an entry only after recording the evidence and decision, applying any verified correction to the editable translation and checking the result in context. If the wording was already correct, record why it stands. If a needed scene is inaccessible or evidence remains inconclusive, keep the item pending across passes, retain naturally unmarked wording where possible and continue other work.

## Translate and edit

Keep editable Hebrew in logical reading order, keyed to the original ID and source. Use recurring names, clue wording and UI labels consistently. For each model-assisted pass, record the model ID, reasoning effort if available, and which entries it drafted or reviewed. Review puzzle instructions, dialogue with gendered verbs, idioms, threats and recurring motifs in context. Check each entry's placeholders, rich text, sprite references, numbers and intentional line breaks against the source. Apply exceptions deliberately when natural Hebrew changes a written-out number or punctuation.

## Write niqqud directly and maintain proper names

By default, write the initial Hebrew translation with full niqqud in the editable, logical-order master, including dialogue and UI, unless the user requests unpointed text. Do not defer it solely to a generated display asset or preview. Preserve the untouched original-language source alongside it. Review the pointing in context as part of translation, and check both source coverage and combining-mark placement in the game's renderer before reporting completion.

Write the niqqud yourself while translating each entry. Do not use automatic vowelizers, niqqud models, APIs, generators, or dictionary-based scripts to add or infer marks unless the user explicitly authorizes that method. File editing, validation, and rendering tools are allowed; they must preserve authored niqqud rather than generate it. Do not substitute an unpointed draft followed by automatic pointing for a directly pointed translation.

Maintain a persistent pronunciation dictionary alongside the translation, keyed to the English source and canonical Hebrew spelling. Prefer the game's spoken English or explicit pronunciation evidence; label readings inferred from spelling and leave ambiguous or invented names pending audio review rather than claiming they are verified. Treat any inherited automatically pointed text as needing contextual editorial review, especially names, grammatical gender, and ambiguous words.

Write reviewed name corrections into the pointed translation files themselves and preserve them in the asset build path. Cover dialogue, menus, UI and manuscript text, including attached Hebrew prefixes and names split across rich-text positioning tags. Require source context when a name's Hebrew spelling is also an ordinary word. For a niqqud-only edit, preserve consonants, stable IDs, punctuation, controls and markup. Track source edits separately from rebuilt packages and renderer verification.

For Jenny LeClue, use `patches-workspace/jenny-leclue/he/nikud/names.json` and `names.py`; the generated text lives in `pointed.json` and `manuscript.json`. Preserve the override handling from the legacy `vowelize.py` and `build_assets.py` scripts in Node.js. Keep unresolved pronunciations recorded with the dictionary and localization provenance.

## Match the original typography

When choosing or changing a Hebrew font, compare representative text from the game with its Hebrew translation at the same rendering scale and baseline. Judge the shape of the strokes, contrast, weight and spacing. Compare visible letter height against the original body letters and capitals. Tune the Hebrew size by its appearance at menu or subtitle size, since equal nominal point sizes can look different.

Check regular, bold, italic and bold italic wherever the game uses them. Verify that each style maps to its intended Hebrew face and stays distinguishable after the game builds or loads its fonts. Include a word with a descender to expose baseline or clipping problems.

Show the user a labeled side-by-side image with one row per style and columns for the original language and the proposed Hebrew. Include the previous Hebrew when replacing a font. Prefer an in-game capture or a preview drawn from the rebuilt font assets. State which was used, report the size adjustment, and identify any style that still needs an in-game check.

Before approving a Hebrew font change, render a complete glyph contact sheet from the actual built font or atlas: all 22 letters, all five final forms, and every precomposed niqqud cluster used by the patch. Draw shared baseline and body-height guides at a fixed size; label code points and record glyph bounds. Inspect every cell, distinguishing intentional ascenders (lamed), descenders (final forms and qof), and the raised yod from accidental baseline shifts. Check mark collisions, clipping and consistent body placement in pointed and unpointed glyphs. Preserve authored niqqud; this is a rendering audit, not vowel generation. Save the sheets and findings, fix demonstrated defects, then regenerate and review the affected sheets. State which styles and in-game checks remain unverified; offline alignment alone does not establish renderer compatibility.

## Test in the renderer

Use the first iterations to verify representative menus and subtitles in-game. Once those render correctly, use lightweight checks for stable IDs, coverage, markup and protected tokens during routine translation. Do not launch the game, render each line, rerender the full catalog or capture screenshots after every edit or batch.

Repeat targeted visual checks when a font, renderer or layout changes, when a new text format appears, or when a specific problem needs investigation. At chapter milestones and final review, sample representative scenes and edge cases. For routine QA, save screenshots only when they document a required comparison, a defect or a verification result that needs visual evidence. The separate curated gallery assignment uses planned capture sessions and does not require per-batch screenshots.

Prototype a visible menu label and a punctuated subtitle before scaling up. If text is blank, inspect the game's font warnings, active atlas and fallback chain. Test final Hebrew letter forms and styled text. Check reading order on wrapped lines containing names, numbers, controller icons and Latin text. Apply visual-order conversion only at build time when the renderer needs it. Reversing an entire paragraph breaks line flow and mixed-direction text.

Reopen the built artifact and verify stable IDs, entry coverage, untouched data and protected tokens. Install from a staged file with a known rollback copy when installation is in scope. Distinguish bundle validation, startup checks and scenes actually observed in-game. Track image-only signs or voiced audio separately if the task includes them.

## Continuing Silver Pines

The first English-to-Hebrew draft used Argos Translate package `translate-en_he` version 1.5, run locally with CTranslate2 on CPU using INT8 computation and beam size 2. Subsequent edits to names, forms of address and dialogue are part of the reviewed catalog.

In the kitor workspace, read the current character glossary and catalog in `patches-workspace/silver-pines/he/`. Use a Node.js port of `build.py` with the pristine English bundle, the logical-order catalog and a staging destination. The builder owns visual ordering. The English slot and patched fonts are part of the tested setup. Use the Unity shared dialogue keys to identify speakers, including keys with numeric suffixes. Preserve the displayed mystery labels. Treat the catalog as the edited source of truth so regenerating a machine draft cannot discard reviewed lines.
