---

name: visionaire-hebrew-localization
description: Render and package Hebrew dialogue, choices and movie subtitles in Visionaire Studio games. Use for Visionaire font probes, RTL fixes and subtitle selection in Deponia, Chaos on Deponia, Memoria and Chains of Satinav.
---

# Visionaire Studio Hebrew localization

Follow the [shared localization requirements](../hebrew-game-localization/SKILL.md). Work on a disposable copy. Record the edition, Visionaire build, platform, architecture, active language scripts and font resources. Trace stable text IDs through speech, choices, interface and movies separately.

## Try fonts before generating per-line PNGs

1. Probe the actual in-game text path with a Hebrew-capable font. Check glyph coverage, combining marks and RTL layout with a pointed name, Latin text, digits, punctuation and a long line. Try a compatible replacement font where supported. A successful draw call can still omit letters.
2. Keep editable Unicode in logical order. Expand variables before bidi layout. Shape RTL paragraphs with attached vowel marks and intact mixed-direction runs. Measure shaped text at the actual size and wrap within the available width. Check stroke, baseline, line spacing and clipping. Avoid reversing strings or splitting grapheme clusters during reveal.
3. Prefer working engine text. If it fails, test a platform-specific shaping bridge with live drawing or on-demand rasterization. Reserve packaged line sprites for paths that still need them. Verify renderer readiness before masking originals and restore text on failure or language change.

## Integrate and check

Use the game's native subtitle selector and confirmation controls. Place **עברית** and **עברית עם ניקוד מסייע** in adjacent positions in that order. Keep the speech selector, voice IDs and audio fields independent. If both positions share a text slot, persist the mode separately and restore it on launch. Derive plain text by removing marks and retain only context-reviewed authored marks for assisted reading. Preserve spelling and punctuation. Refresh visible text and invalidate cached layouts on switching.

Preserve speaker anchors, pauses, reveal, skip and stop events. Track simultaneous speech by instance as well as text ID. Clear stale overlays. Keep native choice actions and hit areas aligned with visible labels and let clicks pass through overlays. Check movie playback separately for cue timing, scaling, seeking and cleanup.

Use the shared testing rules for a brief visual check in both modes. Compare the same pointed line, a wrapped line, a clickable choice and a movie cue. Check punctuation, attached marks, selection persistence and unchanged voice selection. Record whether audio was actually heard.

## Local examples

Inspect available sources under `patches-workspace/<game>/he` including ignored files. Treat these as edition-specific examples.

- **Chaos on Deponia** (`RENDERER-NOTES.md`, `runtime/speech.lua`, `runtime/speech.m`) uses Visionaire 4.2.5. Its menu probe dropped Hebrew in `drawFont`. A custom macOS AppKit module loaded via Lua draws speech and commentary. Movies use a separate timer. Choices and menus still use sprites. The PE32 Windows build cannot load AppKit. Probe Windows independently and retain its working sprite path until verified.
- **Deponia** (`HEBREW-RENDERER.md`, `font.lua`, `font.m`, `language.lua`) uses AppKit layout with Visionaire 5.0.1. An invisible `loadMemoryPNG` result led to temporary PNG files removed after loading. The bounded sprite cache clears on mode changes.
- **Memoria** (`review/renderer.md`, `renderer/niqqud.m`) documents a six-key macOS overlay prototype and reading-specific mark filtering. The muted run established visual behavior only.
- **Chains of Satinav** (`renderer/package-overlay.lua`) wraps the text render hook, matches markers and loads sprites through `vispath:`. Preserve those files while referenced.

## Package by target

Trace manifest entries, Lua lookups and fallback paths in a clean staging directory. Exclude superseded dialogue, commentary and movie PNGs after verifying their replacements. Retain referenced choice, menu, variable label and credit sprites, translated signs, posters, fonts, bridge modules and runtime data as needed. Check the archive and launch without access to build inputs. Keep Cloudflare originals intact and limit exclusions to the new patch.
