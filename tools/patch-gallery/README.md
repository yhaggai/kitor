# Local patch gallery

From the repository root:

```sh
node tools/patch-gallery/build.mjs
node tools/patch-gallery/serve.mjs
```

Open http://127.0.0.1:4325. Nothing is deployed. The generator reads all records in `patches-metadata/all_games.json`, matches artwork using the import queue's explicit `source_idx` and the description metadata mappings, and copies local cover files where available. Otherwise it downloads existing uploaded covers from `assets.kitor.click` once and caches them in ignored `dist/covers/`. Subsequent builds reuse the cache; the finished gallery needs no network except when opening external source and download links.

Search Hebrew or English titles, sort by title or original release year, switch cover languages, or show only games with covers. Select a game for the supplied description, runtime notes, patch links, and source post. Missing artwork uses a title placeholder. Patch metadata alone does not imply support in the Kitor desktop app.
