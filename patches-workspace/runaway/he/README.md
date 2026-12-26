# Runaway Hebrew localization

## Resource-only unpointed Hebrew beta

The current patch candidate installs 5,592 unpointed Hebrew dialogue and inventory entries using two resource deltas and the original game fonts' 27 repurposed high-byte glyph slots. Menu labels and chapter artwork remain English. The executable stays original, and the official ScummVM Hollywood engine can load the same modified resources.

From the repository root, build the local candidate with:

```sh
bun kitor/tools/build_patch_packages.ts --output dist/patches --universal patches-workspace/runaway/he/patch.json
```

The resulting archive is `runaway-he-0.1.0-resource-beta.1.zip`. Its manifest verifies both original resources before applying the deltas and verifies the installed hashes. Kitor's lifecycle retains exactly those two originals for uninstall. Windows uses the reviewed xdelta3 decoder and macOS uses xdelta3. No custom ScummVM executable or complete game resource is bundled.

The local candidate has no published registry download yet. Add it to `kitor/patches/download-packages.json` when its reviewed release and registry patch record are ready.

See the [resource-only builder](resource-probe/README.md) and [Windows verification](resource-probe/windows-test/WINDOWS-RESULTS.md) for rebuilding and testing with the owned Steam edition. The pointed sample and earlier custom renderer remain historical experiments; the package contains only the unpointed deltas.

## Earlier custom ScummVM experiment

The playable Hebrew draft covers 2,009 interface and action entries, 5,592 dialogue and subtitle entries, and six chapter titles. Run `./play.command` to use the last choice (initially Hebrew). In Options use the arrows beside עִבְרִית or English to switch text languages. Voices remain English. To force a language at launch use `./play.command he` or `./play.command en`. The beta is local only.

## Editable catalogs

Use Node 24.10.0 in this directory. The three authoritative UTF-8 CSVs share the header `id,source,translation`. Edit only `translation` in logical Hebrew order. Niqqud is optional; the current resource-only package strips it from the dialogue catalog. Keep whitespace, placeholders and title line breaks intact. The original English dialogue uses % for apostrophes. Use ordinary Hebrew punctuation in its translation.

| Kitor catalog     | File                                   | Editable rows |
| ----------------- | -------------------------------------- | ------------: |
| runaway           | [Dialogue](dialogue.csv)               |         5,590 |
| runaway-interface | [Interface and inventory](catalog.csv) |         2,005 |
| runaway-chapters  | [Title cards](chapters.csv)            |             6 |

Four shortcut keys and two literal Latin labels are locked. The builder reads all three CSVs directly. Keep chapter numbers out of the translations because the builder adds them.

```sh
npm ci
npm run typecheck
node build.ts local/Runaway.app/Contents/Resources/hollywood.dat local/he
npm test
```

The build needs the local app described in [renderer notes](renderer/README.md). Run `./play.command` to resume the saved language. Switch languages in Options.

## Hebrew with and without niqqud

The Options language arrows cycle through English, pointed Hebrew and unpointed Hebrew. The same Hebrew archive and three contribution CSVs serve both Hebrew modes. The engine derives the unpointed text when loading the catalog by removing Hebrew combining marks, preserving letters, punctuation, numbers and layout controls. The selected mode is saved in the profile. Use `./play.command he`, `./play.command he-plain` or `./play.command en` to select a mode explicitly on startup.
