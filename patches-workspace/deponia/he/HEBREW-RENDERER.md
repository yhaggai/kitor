# Deponia Hebrew on macOS

## Player controls

Use the game's subtitle arrows to select either **עברית** (no marks) or
**עברית עם ניקוד מסייע** (selective marks), then confirm with the checkmark.
The two adjacent positions share the original Israeli flag. The speech
carousel is independent. Confirming English restores native English text.

The game stores the English text slot for both Hebrew choices. The file
`kitor-he/text-language` distinguishes them when the profile loads. It
belongs to this game copy, outside the saves. Replacing the copy can reset it.

## Text rendering

The pointed catalogs remain editable. `niqqud.ts` uses selected name and
term readings reviewed against `glossary.tsv` and English context. It keeps
only marks already present on the corresponding letter. For example,
the tutorial's press and cursor have reading guides, and the opening song
keeps the holam in בעֹז. Ordinary prose loses its marks. Add new
context rules there, without modifying the source spelling. The native
plain mode strips the remaining marks while preserving Hebrew punctuation.

`text-rows.ts` uses the legacy sprite keys as style references and takes
text from `translation-catalog.csv`. The serialized Lua table includes
text, width, ink and anchor. The hook preserves game timing, hit areas and
positioning. Credits use the original line order and fade. AppKit lays out
the requested string on demand. Visionaire 5.0.1 returned an invisible
sprite from `loadMemoryPNG` in the first trial, so the hook loads each
fresh raster through a temporary PNG and removes it immediately. Up to
64 sprites are cached. A mode switch clears the cache.

## Movie captions

The local Steam preview targets the Intel macOS executable. Visionaire pauses
the Lua main loop during video playback. The existing Lua handler enables the
module for language ID 1 with visible subtitles. The module samples open video
files at 30 Hz and starts its clock when it first sees a new file. This clock
does not track seeking or pausing. A close and reopen of the same video entirely
between timer ticks can also escape detection.

The player also draws its own English ASS stream during the opening song.
The native module returns true to Lua through this build's exported
`lua_pushboolean` only after validating each movie's cue count, timing and
text. While active, the Lua handler selects `heb` in
`VGameVideoSubtitleLanguage` to avoid a second subtitle layer. The game
overwrites this field on startup, so the handler checks for changes each
frame. On disable it restores the previous value if the override is still
present. The movie files and audio selection stay untouched.

The editable text is in `subtitles/video-catalog.csv`. The 270 IDs cover 24
video files, with 135 distinct lines across the paired resolutions.
`subtitles/movie-timing.tsv` contains only the first three columns of
`video.tsv` from `subtitles/extract.ts` on Steam depot 214351. Preserve the
source order and ASS centisecond timestamps when refreshing it. No subtitle
images or original video files are needed to generate the timeline.

## Local build

Run from `patches-workspace/deponia/he` in a fresh checkout on macOS with Node
26, npm, Bun and Xcode command line tools. Only npm needs network access.
No game installation, R2 hydration or previously generated sprites are needed.

```sh
npm ci --no-audit --no-fund
npm run build
npm test
```

The checked-in `osx/patch.json` pins the verified Steam macOS preview.
Kitor treats a manifest directly in the language folder as a two-platform
release. This candidate is macOS-only and stays outside that release path.
The build compiles both x86_64 modules, writes the five inputs and a staged
manifest to `dist/osx`, then invokes Kitor's packager with `--platform osx`.
The resulting archive is `dist/deponia-he-0.0.8-preview-osx.zip`. Native
module digests in the staged manifest can vary with Clang and the SDK.
The build does not update the catalog, download game files or publish.

The Lua reconstruction recipe references the original 2,060,056 bytes from
Steam depot 214351 by length and digest. Its pinned hash protects the suffix
and the byte range. When deliberately revising translations or Lua, supply
the pristine script to recompute and verify the installed hash, then review
the staged manifest before replacing the checked-in one.

```sh
npm run build -- "$ORIGINAL"
node verify-preview.ts dist/osx "$ORIGINAL"
diff -u osx/patch.json dist/osx/patch.json
```

Only `cues.json` and `captions.so` go in `kitor-movie`. The two retained
illustrations in `art/` are the local preview's existing localized assets,
unchanged in both modes. They are packed into `kitor-he/images.bin`.

| Use                  | Dimensions | File                                                                   |
| -------------------- | ---------- | ---------------------------------------------------------------------- |
| Main menu sign       | 1219 × 649 | `f3875b23155cfeb367c8c7c2545d27ce82f5784dc10b86f4875b09c740001842.png` |
| Wanted poster detail | 35 × 9     | `5f52f7a9df45f2281cb7396b9c4f12824c3c75d2e49fc3730ad4361e0c938a6b.png` |

On a cache miss, `kitor-he/font.so` and the Lua hook use a transient
`kitor-he/render-<time>-<serial>/label.png`. Movies draw into the AppKit view.
