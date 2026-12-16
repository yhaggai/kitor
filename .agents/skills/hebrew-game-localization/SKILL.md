---

name: hebrew-game-localization
description: Translate or revise a video game's text into Hebrew, build a speaker and mood glossary, and verify the localization in the game's renderer. Use for Hebrew game patches, dialogue editing, and RTL or missing-glyph issues.
---

# Hebrew game localization

Match the requested scope. A glossary review can end with editorial changes. A playable patch needs a verified build and a reversible install.

The 2026-10-31 skill edit used OpenAI Codex with model gpt-6-astra and low reasoning effort.

## Translation tools

Do not use Python for localization work, including one-off commands. Use strict TypeScript on Node.js for scripts that extract, edit, validate or package translations. Port any required steps from legacy Python or JavaScript scripts to TypeScript before running them. Pin dependencies with a lockfile, document the Node version, run npm ci and npm run typecheck in the patch workspace, then regenerate and compare coverage, rendered output and package hashes.

## Start from the game's evidence

Identify the build, text storage and active language slot. Keep an untouched source and inventory tables by stable entry ID. Preserve duplicate English strings under separate IDs. Look for shared key tables, scene names and speaker IDs before translating dialogue. A displayed label can hide an identity, and a phone or TV can carry several voices.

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

Maintain a glossary with the English label, canonical Hebrew name, aliases, grammatical gender, pronouns, forms of address and the source that establishes them. Distinguish speaker, addressee and third-person subject. If a name or role leaves gender unresolved, use natural unmarked wording such as ״אפשר לעזור?״. Preserve what the player knows at that scene.

Give each recurring speaker a short voice note grounded in their lines. Record how the mood changes between scenes and how to express it in Hebrew through vocabulary, rhythm, pauses or interruptions. Read both sides of an exchange together. In a car argument, Alice telling Eddie ״תעצור״ and Eddie telling Alice ״תירגעי״ require different agreement even when their lines occur in the same table.

## Queue dialogue with uncertain agreement

Whenever the right Hebrew gender or singular/plural form is unclear, add the line to a separate review queue in the localization workspace. Record the stable dialogue ID, source line, scene or branch if known, whose agreement is unclear (speaker, addressee or third-person referent), and the question to resolve. Keep a naturally unmarked draft where possible while the line is pending.

Review the original voice acting for the line and the surrounding exchange first. Listen for names, replies and other cues that identify who is speaking, who is being addressed, and whether the line refers to one person or a group. If the audio is unavailable or inconclusive, run the game when possible and reach the matching scene or branch. Use who is present, who responds and what happens on screen to resolve the agreement, then check that the Hebrew subtitle fits the exchange.

Record the evidence and apply the verified wording to the editable translation before closing the queue entry. If the scene is inaccessible or the evidence remains inconclusive, keep the entry pending and retain naturally unmarked wording where possible.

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

Prototype a visible menu label and a punctuated subtitle before scaling up. If text is blank, inspect the game's font warnings, active atlas and fallback chain. Test final Hebrew letter forms and styled text. Check reading order on wrapped lines containing names, numbers, controller icons and Latin text. Apply visual-order conversion only at build time when the renderer needs it. Reversing an entire paragraph breaks line flow and mixed-direction text.

Reopen the built artifact and verify stable IDs, entry coverage, untouched data and protected tokens. Install from a staged file with a known rollback copy when installation is in scope. Distinguish bundle validation, startup checks and scenes actually observed in-game. Track image-only signs or voiced audio separately if the task includes them.

## Continuing Silver Pines

The first English-to-Hebrew draft used Argos Translate package `translate-en_he` version 1.5, run locally with CTranslate2 on CPU using INT8 computation and beam size 2. Subsequent edits to names, forms of address and dialogue are part of the reviewed catalog.

In the kitor workspace, read the current character glossary and catalog in `patches-workspace/silver-pines/he/`. Use a Node.js port of `build.py` with the pristine English bundle, the logical-order catalog and a staging destination. The builder owns visual ordering. The English slot and patched fonts are part of the tested setup. Use the Unity shared dialogue keys to identify speakers, including keys with numeric suffixes. Preserve the displayed mystery labels. Treat the catalog as the edited source of truth so regenerating a machine draft cannot discard reviewed lines.
