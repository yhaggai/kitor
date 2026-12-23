# Windows resource-only test

Use Steam-owning app 7210, depot 7213, manifest 4586120946186974236. Sign into Steam normally, install Runaway, and confirm the original game starts before patching.

The two test modes are independent and must each start from the original resources. The root deltas provide all 5,592 unpointed dialogue and inventory rows, leaving menu labels and static chapter artwork in English. The pointed-sample deltas test just Gina's early subtitle “בְּבַקָּשָׁה, אַל תֵּלֵךְ!” and deliberately repurpose uppercase glyphs. Additional English text can look incorrect in that sample.

## Apply and test

1. Close Runaway and find its installed root through Steam's Browse local files.
2. From the directory containing this README, read manifest.json. Use Get-FileHash -Algorithm SHA256 to verify Runaway.exe, both original resource files and both selected delta files. Stop if a hash differs.
3. Make a backup of the two unmodified resource files in a separate directory outside the game. Preserve the original executable and saves. Obtain xdelta3 from a trusted source or use Kitor's verified Windows xdelta3 utility.
4. Decode each delta to a separate staged output with xdelta3 -d -s ORIGINAL DELTA OUTPUT. Verify both output SHA-256 values against the manifest before copying either output onto the game. If copying fails, restore both backups.
5. Launch the stock game through the signed-in Steam client. Enable subtitles in Options if needed. Capture the opening hospital conversation with the installed resource variant. For the unpointed variant, check RTL, punctuation, a wrapped dialogue line, choices and items when reachable. The executable SHA-256 must remain identical.
6. Launch the same game resources using an unmodified official ScummVM daily build and enable subtitles. Note its recognition result and version. Capture the same representative lines.
7. Restore the two backups and verify the original hashes. Run the other variant independently if time permits. Report actual observed results, including launch errors and visual defects.

The deltas have been decoded and compared byte for byte on macOS. Both original resource lengths and the ScummVM detection regions are preserved. Do not upload owned full game resources.
