# The Dark Eye: Memoria

The Hebrew preview targets Steam 243200 on macOS, build 1456990. Its x86_64 renderer uses the original English speech and adds Hebrew interface text and subtitles. The Windows profile supports discovery and original launch.

## Build the preview

From a clean checkout, run the Kitor package builder with Bun. It hydrates the SHA-256-pinned inputs from Cloudflare R2. The disposable debug preview uses the workspace dist folder.

```sh
bun kitor/tools/build_patch_packages.ts --platform osx --output patches-workspace/memoria/he/dist patches-workspace/memoria/he/patch.osx.candidate.json
```

The expected archive is `memoria-he-0.1.0-osx.zip` with SHA-256 `62220eac6f5746862db13311d488b2e662e87956acc1b01d3c11bf1876d876fb`. The same archive is available at [Cloudflare R2](https://assets.kitor.click/patches/memoria/he/62220eac6f5746862db13311d488b2e662e87956acc1b01d3c11bf1876d876fb/memoria-he-0.1.0-osx.zip).

The plan reconstructs the English Lua script from the verified original and a Hebrew extension with QA triggers removed. It applies 22 video deltas using xdelta3 and creates five files under Contents/Resources/memoria-he. The indexed image store contains 7,774 unique PNGs for 13,696 IDs. The installer backs up only 23 originals. The generated archive contains no full game scripts, original movies, saves or game binaries.

## Edition evidence

Steam Mac resource depot 243202 uses manifest 4278298678371141490. Runtime depot 243204 uses manifest 3674902249665920403. The Windows detector uses the merged 243201 and 243203 depots. Both layouts require exact executable and data.vis fingerprints. The Hebrew preview additionally requires the Mac file paths and the original script and movie checksums.

The lifecycle harness tested installation and uninstall using copies of the original affected files. It verified the installed hashes, restored all 23 original files, removed the five created files and preserved two unrelated files. The native Windows test covered detection only.

## Source review

The editable catalog and review records are included here. For source regeneration use Node 26, the locked dependencies, FFmpeg and the Mac toolchain. The game inventory and pristine inputs are local. See review/renderer.md for trial evidence. The original renderer trial used separate PNGs. The preview packages these bytes in an indexed file. The input archive inputs/mac-render.zip preserves the original trial images for comparison.

Run `npm ci`, `npm run typecheck` and `node --test *.test.ts` here. Movie tests require the local film fixtures. The release gate still requires native Windows Hebrew support, managed installation, editorial review, visual checks and a verified gallery.
