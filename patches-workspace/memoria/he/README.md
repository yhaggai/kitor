# The Dark Eye: Memoria

Steam app 243200, build 1456990. This is a discovery entry with a Hebrew translation under review. The Windows profile launches the original executable. The Hebrew overlay uses a macOS x86_64 module.

## Reproduce the Mac trial

Use the original Steam game and a disposable test copy. Do not place the game's files in the project. The Steam Mac depots are 243202 and 243204. The Windows detection fixture combines 243201 and 243203. The registry records exact executable and archive hashes. The Windows test checks detection only.

From the repository root, hydrate the localized overlay files.

```sh
bun kitor/tools/hydrate_patch_inputs.ts --manifest patches-workspace/memoria/he/README.md
```

The input archive `inputs/mac-render.zip` contains the 7,774 deduplicated PNGs, image lookup, caption timeline and native module from the Mac trial. The SHA-256 is pinned in `kitor/tools/patch-build-inputs.json`. Build inputs exclude game binaries, original scripts, videos, saves and test screenshots. The archive is a renderer input, not a standalone patch.

Use Node 26, the locked dependencies, FFmpeg and the macOS toolchain. From this directory, run `npm ci`, `npm run typecheck` and `node --test *.test.ts`. The media tests require the local original and translated film fixtures. See review/renderer.md for the private inventory, build commands and trial evidence. The current build also requires the locally exported English runtime inventory and the original voice script. A clean checkout alone cannot launch the game.

The managed installation, visual review, Windows Hebrew renderer and gallery remain pending. The Mac prototype was tested in an isolated game profile with English speech.
