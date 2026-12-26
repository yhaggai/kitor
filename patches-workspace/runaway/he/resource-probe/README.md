# Runaway resource-only localization experiment

The approved Hebrew dialogue CSV in the parent directory remains the source of truth. The unpointed candidate generates visual-order Hebrew in the stock Windows retail resources without modifying Runaway.exe or ScummVM. It is the resource-only package defined by `../patch.json`. The pointed sample below is retained as experimental evidence.

## Findings

The English Hollywood font uses an eight-bit lookup table. The Steam data has 181 entries in each of its caption and menu fonts, stored in RESOURCE.000 chunks 125/126 and 148/149. The stock English map exposes 128 distinct usable slots, including Latin letters, numbers and punctuation. Only 42 slots are reachable through high bytes. The current translation contains 370 distinct pointed Hebrew clusters. A separate glyph per cluster cannot fit into this mapping.

A focused test replaces ten uppercase glyph slots with precomposed letter-and-niqqud bitmaps and encodes one subtitle in visual order. The official macOS ARM64 daily build, ScummVM 2026.4.1git38121-g848ccca952a, detected the modified game and rendered the hospital line stage202-large.643, “בְּבַקָּשָׁה, אַל תֵּלֵךְ!”. Other uppercase text can be corrupted by the test font. The pointed sample is only a proof of rendering.

A second experiment split consonant forms and reusable vowels into two adjacent characters. The 5-pixel contour-dependent kerning produced detached vowels and excessive spacing. The current corpus needs 47 consonant forms including dagesh and shin/sin and 11 distinct vowel marks (plus the empty pattern). Further work would need to position these accurately within the engine constraints.

The unpointed experiment uses 27 distinct high-byte slots, preserves ASCII letters and punctuation, removes Hebrew combining marks from the pointed CSV, wraps the logical text conservatively and uses FriBidi to convert each resulting line to visual order. All 5,592 dialogue and inventory rows fit their original 41/321-byte records. Original cue descriptors are preserved. Both modified resource files retain their exact original sizes and required detection hash regions. Menu labels, static chapter artwork and other interface text outside the dialogue archive remain English. Wrapped dialogue, mixed-direction text and choices need further play testing.

## Earlier Kitor approaches

- Space Quest 4 uses visual-order Hebrew in the English SCI slot, Hebrew bitmap font overrides and an occasional composite glyph. This is the closest precedent. See ../../../sq4/he/build.py and its README.md.
- Space Quest 6 overrides one message module and 21 bitmap font resources, preserving existing glyph bitmaps. Its opening sample was verified in a stock SCI32 build. See ../../../sq6/he/README.md.
- Pajama Sam uses the existing SCUMM Hebrew language and subtitle support. See ../../../pajama/he/README.md.
- Toonstruck uses a custom runtime profile in Kitor. The older resources alone do not establish a universally resource-only solution. See kitor/patches/registry.json.

## Rebuild locally

From the parent he directory, install the locked Node.js dependencies, then run:

```sh
node resource-probe/build-plain.ts "/path/to/owned/depot_7213" local/resource-probe/next resource-probe/plain-glyphs.json
```

Requires Node 24.10.0 and the FriBidi CLI. The included glyph JSON is a generated 18-pixel Arial Bold sample. GlyphSample.swift regenerates it on macOS. The builder creates an isolated directory, verifies source SHA-256 and source text, requires all dialogue rows to fit, and outputs only the two patched resources. This output is for generating deltas against the owned edition. The sample tools and generated glyphs make the technical work reproducible.

## Windows handoff

Use the [Windows test instructions](windows-test/README.md). The original Runaway.exe started under isolated Wine 11.23 but showed “Failed to find Steam.” Testing with authenticated Steam on Windows is pending.

The final 18-pixel wrapped unpointed build was also launched in the official daily. Brian's opening narration displayed Hebrew, and game recognition remained successful. The two unpointed and two pointed-sample xdelta files were decoded against the original Steam resources and compared byte for byte with their generated targets. The test package is intentionally separate from the existing Kitor runtime patch until Windows and further in-game checks pass.
