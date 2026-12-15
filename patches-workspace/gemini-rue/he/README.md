# Gemini Rue • קללת תאומים

Steam app 80310, build 26213509. Windows depot 80311 (manifest
2985250754056623958) contains the same AGS archive as macOS depot 80312
(manifest 3640305839594094641), embedded between the Windows engine and
its 20-byte trailer. The registry recognizes both layouts by Steam app ID
and required files. Installation checks the original archive and settings
hashes. Kitor backs up the archive or executable and acsetup.cfg. It adds
Hebrew.tra and the font license, and restores the originals on uninstall.

## Text and build

[Catalog entry 164](../../../patches-metadata/164_gemini_rue.json) links to
the Hebrew Adventure translation and credits Gal Shemesh for AGS tooling.
The 5,728 entries in translations.json retain the original order, duplicate
keys and voice cues from the supplied v1.0.0 Hebrew.tra. Edit only the
Hebrew values in logical reading order. Preserve speech IDs and formatting.

Extract the ZIP in upstream, then extract Hebrew.tra from the NSIS archive
with 7-Zip. Set GEM_MAC to the clean GeminiRue.app/Contents/Resources folder
and GEM_WIN to the clean Windows Steam folder. From the repository root run

```sh
dir=patches-workspace/gemini-rue/he
node "$dir/package.cjs" /path/to/Hebrew.tra "$GEM_MAC" "$GEM_WIN"
bun kitor/tools/build_patch_packages.ts --output dist/patches "$dir/patch.json"
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches "$dir/patch.json"
cargo test --release --locked --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test gemini_rue
```

The checked-in payload is sufficient for packaging. The recipes copy ranges
from the user's original and insert font offsets and a remapped copy of Noto
Sans Hebrew (SIL OFL 1.1). The original GOG executable delta is edition-specific.
AGS 3.6.1.36 reversed English with the UTF-8 translation. The Steam build
uses byte positions 224–250 for Hebrew and a matching glyph map in font
slots 3–6. AGS handles right-to-left display.

## Verification

On Apple Silicon the staged Steam game displayed the main menu, credits and
opening dialogue in Hebrew, including the number 60. Separate app copies
share user preferences with Steam. Test with a clean profile. With both
environment variables exported the harness detects both owned installations
and checks selective backup and restoration on disposable subsets. Both
plans passed on macOS. Native Windows gameplay, save/load and later scenes
remain unverified. Keep release_ready false pending release review.
