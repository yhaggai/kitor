# Hebrew game banners

## Layered desktop banners

The desktop catalog keeps the flat images in `kitor/src/data/game-banners.json` for
older clients and fallback rendering. The corresponding `game-banner-layers.json`
records the clean landscape, logo and title position. A signed catalog revision
with a different Hebrew source uses its own artwork until the layout is reviewed.
Games with separate `logo` and `logoHe` images can use those directly.

`layers.json` records the edition, source, public URL and SHA-256 for
each layer. Cloudflare R2 serves the artwork through `assets.kitor.click`.
Use a transparent logo when available. Keep the original stylized banner in
each language until a clean landscape and a separate logo are available.

Measure `placement` from the left and top edges of the banner in percentages.
Review both languages at the top of the
page, while scrolling, at the lower limit and on return. Check the narrow view,
reduced motion and the sticky navigation before changing the source.

## Original publication

34 Hebrew-only banners cover every game with a patch in `kitor/patches/registry.json` as of 2026-11-07. Classic and remastered editions use separate artwork, including both Monkey Island games and Day of the Tentacle.

- Public gallery: https://assets.kitor.click/banners/index.html
- Public manifest: https://assets.kitor.click/banners/manifest.json
- Bucket: `kitor-assets`
- Keys: `banners/<registry-id>/he/<sha256-prefix>.png`
- Dimensions: 2172 × 724 (3:1), PNG
- App mapping: `kitor/src/data/game-banners.json`

`manifest.json` records the selected local generation, source artwork URLs, Hebrew titles, complete SHA-256 hashes, dimensions and public URLs. These are AI-localized adaptations, not official Hebrew publisher artwork. Steam/GOG wide artwork was preferred; classic box illustrations were adapted where a suitable edition-specific wide source was unavailable. Local `originals/` and `hebrew/` include sources and drafts; only selected Hebrew outputs are published. Artwork binaries follow the repository's existing assets ignore rule.

The app supports Hebrew-only banner records and hides its language selector when only Hebrew is present. All published records use this mode. Existing cover selection remains independent.

Uploads use the authenticated Wrangler CLI with `--remote`, Hebrew content language, PNG MIME type and immutable caching for content-addressed images. The manifest/gallery use a five-minute cache lifetime. `upload-result.json` lists uploaded keys; `verification.json` records public byte/hash verification.
