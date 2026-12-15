---
name: ags-hebrew-localization
description: Localize Adventure Game Studio (AGS) games into Hebrew or port an existing AGS translation between editions. Use for AGSTranslation .tra dictionaries, CLIB game archives, AGS fonts, reversed English, missing glyphs and RTL troubleshooting.
---

# Adventure Game Studio Hebrew localization

Write reusable localization scripts in TypeScript with ES module imports. Run them with Node.js with native TypeScript support or Bun. Use Node.js for one-off commands. For editorial work follow [Hebrew game localization](../hebrew-game-localization/SKILL.md). For Kitor integration use [game onboarding](../kitor-add-game-patch/SKILL.md) and [patch lifecycle](../kitor-patches/SKILL.md).

## Establish the target

Confirm AGS from the runtime log, archive signature or translation header. Record the engine and compiled game versions, game identity, store, build, platform and hashes. Look for a standalone .ags or ac2game.dat, a CLIB archive appended to an executable, and separate audio or speech files. Check macOS app Resources and the Windows game directory separately. Use a disposable copy and isolate user settings and saves where supported. A copied app can still share the original profile.

Inspect a supplied installer as an archive. Separate the translation, fonts, runtime, settings and binary deltas. Apply a delta only to its matching verified input. An incompatible delta can still accompany a useful translation.

## Inspect the dictionary

From the repository root, compare an upstream translation with a shipped translation from the target edition.

```sh
node .agents/skills/ags-hebrew-localization/scripts/inspect-tra.ts Hebrew.tra Spanish.tra
```

The read-only helper reports identity IDs, string framing, entry counts and exact source-byte overlap for the identity-first AGS layout. The second file is optional. A stock dictionary may be incomplete. Investigate mismatches in voice prefixes, punctuation, encoding and edition changes before reusing keys. If the layout differs, inspect that version's block structure before adapting the reader. For a game without translations, obtain source lines from its own AGS project or a compatible extractor.

Keep a UTF-8 logical-order catalog with stable IDs or original ordinals, duplicate keys, speech cues such as `&511`, placeholders, markup and line breaks. Preserve source bytes for lookup. Verify the target game's identity, dictionary terminators, text options and encoding extensions against its own files. Reopen the generated translation and compare each pair with the catalog.

## Diagnose one visible menu item and one spoken line

Start with native Unicode and RTL support. Check the effective language in acsetup.cfg, user overrides and scripted language changes. Observe the screen after startup. An initialization log alone cannot confirm translation lookup.

| Symptom | Next check |
| --- | --- |
| Reversed English | Compare exact source keys and try the target's stock string framing and encoding. RTL may be running on fallback English. |
| Boxes or garbled symbols | Trace the text bytes to glyphs in the actual loaded slots, including outline and speech fonts. Inspect embedded assets if loose overrides have no effect. |
| Hebrew in the wrong order | Check native RTL and any earlier reversal. Keep a single direction conversion. Test wrapped lines, numbers, punctuation, Latin words and progressive reveals. |
| Missing or clipped letters | Check final forms, font metrics, outlines, combining marks and the actual rendering scale. |

If a legacy byte path is necessary, inventory every character, reserve unused codes, and generate the matching font map and dictionary together. Reject unmapped characters. Preserve control bytes and speech IDs. Check font licensing and include required notices. Validate archive bounds, directory entries and any executable trailer. Compare unaffected assets byte for byte.

## Worked example

[Gemini Rue](../../../patches-workspace/gemini-rue/he/README.md) on Steam used AGS 3.6.1.36. UTF-8 initialization succeeded while the menu showed reversed English. Byte-mode lookup produced boxes until the font map matched. Its [encoder](../../../patches-workspace/gemini-rue/he/legacy-hebrew.cjs), [archive builder](../../../patches-workspace/gemini-rue/he/embed-font.cjs) and [package generator](../../../patches-workspace/gemini-rue/he/package.cjs) demonstrate the fix. Re-derive byte ranges, font slots, offsets, archive framing and fingerprints for each game. Compare platform archives before sharing a recipe.

Verify in-game menus, dialogue, choices and save/load on each supported runtime. Record observed results separately from package checks and cross-platform file restoration tests.
