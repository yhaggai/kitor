# Moomin Hebrew dubbing 0.2.0

The debug registry offers two independent install choices for Steam build 26887812.
The existing he package keeps the original voices. The he-x-dub package
includes the entire Hebrew translation and automatically plays Hebrew dialogue.
Kitor restores the active package before a different one can be installed.
Both packages share the pointed text, artwork, animation and save fixes.
The dubbed package adds a helper and a voice archive. It replaces only the
managed assembly delta. A missing clip falls back to normal game playback.

Build from the repository root with Python 3.11+ and bsdiff4 1.4.4,
.NET SDK 9.0.100, Bun, the two original Steam game roots for build 26887812,
the existing candidate deltas, and the approved voice archive. Set WIN to
the folder containing Summer and MAC to Summer_mac.app.

```sh
python3 patches-workspace/moomin-midsummer-madness/he-x-dub/build.py \
  "$WIN" "$MAC" output/moomin-opening/moomin-dubs-he.zip
out="$PWD/output/moomin-dub-patch"
unzip -o "$out/moomin-midsummer-madness-he-x-dub-0.2.0.zip" -d "$out/extracted"
unzip -o dist/download-patches/moomin-midsummer-madness-he-0.1.6-download1.zip -d "$out/text"
MOOMIN_TEXT="$out/text/_platforms" MOOMIN_PACKAGE="$out/extracted" MOOMIN_WIN="$WIN" MOOMIN_MAC="$MAC" \
  cargo test --locked --manifest-path kitor/tools/lifecycle-harness/Cargo.toml --test moomin_dubbing
(cd kitor && bun test ./tools/patch_options.test.ts)
```

The lifecycle test accepts either original depot independently. Set
`MOOMIN_PACKAGE` and at least one of `MOOMIN_WIN` or `MOOMIN_MAC`.

The builder verifies the SHA-256 of the 3,846-clip archive and the original
game inputs. The output folder contains the universal ZIP and separate
Windows and macOS ZIPs. The stage directory contains the lifecycle manifest.
Keep the generated audio and game files out of Git. Publishing the package
and updating the signed download catalog are separate release steps.

Debug builds read unpublished previews from
`patches-workspace/<preview slug>/<language>/dist/<filename>`.
The builder copies the universal ZIP to that directory. Kitor checks the
registry SHA-256 before staging. If a rebuild changes the digest, review the
new archive and update its digest and size in the registry. The release
catalog continues to offer the published `he` version.
