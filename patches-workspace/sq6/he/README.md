# Space Quest 6 Hebrew prototype

The source is Space Quest Collection on Steam (app 10110, depot 10111), English DOS data. The migration and build use the SCI32 resource map, STACpack format and V4 message records as documented by the local ScummVM source. The fingerprints are in [provenance.json](provenance.json). The original game directory is used read-only.

[translation-catalog.csv](translation-catalog.csv) contains 4,346 records across 74 message modules. The key includes module, noun, verb, condition, sequence and record index, preserving duplicate source lines. The talker column records the engine ID. This pass extracts the message resources. Script literals, graphics and other resources still need inventory. Three Hebrew captions in module 99 are the technical sample. The full language pass is reserved for GPT-6 Astra.

See [character-glossary.md](character-glossary.md) for talker IDs, Hebrew names, grammatical gender, forms of address and scene evidence.

## Rebuild

Run from the repository root with Python 3.11+, Pillow and the FriBidi CLI. The font is the workspace's Noto Sans Hebrew variable face, under the SIL Open Font License.

```sh
python3 patches-workspace/sq6/he/sci.py "$SQ6_GAME" /tmp/sq6-source.csv
python3 patches-workspace/sq6/he/build_probe.py "$SQ6_GAME" \
  patches-workspace/sq6/he/translation-catalog.csv dist/sq6-probe
python3 kitor/tools/build_patch_packages.py --check dist/sq6-probe/patch.json
python3 kitor/tools/build_patch_packages.py --universal --output dist/patches dist/sq6-probe/patch.json
```

The package adds or overrides one message module and 21 bitmap font resources in the patch directory. It preserves all existing glyph bitmaps and adds Hebrew letter slots. It does not need the original game archives included in the ZIP. Enable subtitles in ScummVM to view the probe. The stock detector identifies this generated font variant as English. The short captions use visual order at build time to test rendering in that configuration. Keep Hebrew in logical order in the CSV. For the full patch, validate the ScummVM native Hebrew path and wrapped lines before settling on the rendering approach.

The existing Kitor game entry and Steam recipe already identify this edition. The contribution catalog is registered for development. The public download list requires a hosted release URL, so the local prototype stays out of that list. Its package metadata is recorded in provenance. Release readiness is false.

## Verification

The macOS ARM64 ScummVM source build (`cb5e7c80ae8`, SCI32 enabled) detected the disposable game copy, recognized all 21 font overrides and module 99, and displayed the Hebrew captions in the opening tribunal. The game frames and 2x subtitle comparison are in `dist/sq6-scummvm-font-check.png`. Both package plans passed the Kitor package builder. Native Windows gameplay, app install and uninstall, wrapping, and the untranslated UI remain to be verified before a release.

Hebrew bitmaps use the original lowercase text baseline for each font. Ascenders and descenders retain their vertical offsets. The updated opening comparison was captured with the rebuilt package.
