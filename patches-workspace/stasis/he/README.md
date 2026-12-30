# STASIS (2015) Hebrew beta 0.1.21

Steam app 380150. Select the Israeli flag in the language menu. On Mac this occupies the Turkish flag position. English voices remain intact. The editable Hebrew in translation-catalog.csv retains pronunciation marks. The renderer keeps them on selected names and lays out right-to-left text before embedding glyphs. Some credit rows intentionally keep their original spelling.

## Supported originals

| Platform             | Depot  | Manifest            | Original Stasis.vis SHA-256                                      |
| -------------------- | ------ | ------------------- | ---------------------------------------------------------------- |
| macOS, build 5616936 | 380154 | 215479719024967061  | 332666f8489954d57d6f75309788dafe3aff416ed3bd8e3f064b907989c05056 |
| Windows              | 380152 | 7643902079216435154 | c48ac22e458610154a2617ccd1b6a7a07fa6a2bfa6287408099cd7890e49ead8 |

Kitor applies a hash-checked BSDIFF to Stasis.vis and adds the listed kitorIL files beside it. On Mac the directory is Stasis.app/Contents/Resources. Use Kitor's normal uninstall to restore the archive and remove only managed artwork. Save files are outside the plan.

## Rebuild

From the repository root hydrate Kitor patch inputs, then run

```sh
KITOR_PACKAGE_GAMES=stasis bun kitor/tools/validate_game_packages.ts
bun kitor/tools/build_patch_packages.ts --universal --output dist/qa patches-workspace/stasis/he/patch.json
```

To rebuild the deltas after a catalog edit, copy the two owned original archives into a private directory as mac.vis and win.vis. Set INPUTS to its absolute path. From this folder with Node 26, zip, and bzip2 installed, run

```sh
npm ci
npm ci --prefix assets
npm run typecheck
for f in "$INPUTS/mac.vis" "$INPUTS/win.vis"; do
  node pipeline/build.ts "$f" && node pipeline/test-slot.ts "$f" || exit 1
done
node pipeline/package.ts "$INPUTS"
```

The source build creates disposable outputs in staged.local. Its development ZIP uses different compression from Kitor's universal archive. On changes review the generated manifest, register updated binary inputs, and rebuild the universal ZIP before updating registry hashes. Keep original game files and generated archives out of Git.

## Validation and remaining checks

Both editions passed archive reconstruction, original-language preservation, version checks and selective rollback on disposable copies. The live Mac checks used an isolated game, scripted scene entry and native game actions. They covered the menu, journals, elevator, three pushes, gunfire and both crew annex signs. Camera shake and fast rotation may shift the label slightly. Check occlusion and room re-entry in ordinary play. Windows still needs native gameplay testing. The Steam download catalog includes both supported depots. The Hebrew patch remains a local preview.
