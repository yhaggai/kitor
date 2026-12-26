# Registry schema and shared vocabulary

`packages/registry/src/index.ts` defines the registry vocabulary and its strong
TypeScript types. App and shared UI consumers import `Tag`, `Store`, `Platform`,
`PatchLanguage`, and source constants from `@kitor/registry`. This entry point has
no Zod runtime dependency, keeping UI imports lightweight.

`packages/registry/src/schema.ts` builds Zod enums from that vocabulary and exports
registry schemas, inferred structural types, and `validateRegistry` through
`@kitor/registry/schema`. `tools/registry/schema.ts` re-exports it for existing
validation callers. Identifiers, versions, paths, arguments, and descriptions
remain strings. `CatalogSourceType` also includes `store` for store-only API
entries; it is not an installable registry source. `local-preview` represents the
existing development-only local package source.

From the repository root:

```sh
bun run registry:validate
bun run registry:test
bun run registry:typecheck
bun run ui:check
```

After changing the vocabulary or schema:

```sh
bun run registry:schema
```

Commit both generated outputs: `kitor/patches/registry.schema.json` for editor
validation and `kitor/src-tauri/src/services/registry_vocabulary.rs` for native
registry models, launch/detection capabilities, and patch platform selection. CI
checks these files for drift, tests consumer behavior, and typechecks the app/UI.
Do not edit generated files directly. Category labels and icons use exhaustive
records so new tags require corresponding UI entries.

VS Code associates the registry JSON with its generated schema through workspace
settings. Objects reject unknown fields to catch spelling mistakes. Optional and
nullable fields preserve existing Rust registry conventions. Cross-record checks
also reject duplicate game identities and incompatible launch capabilities; these
checks are not represented in JSON Schema. Runtime path safety, downloads, game
compatibility and gameplay still require their existing checks. Persisted database
strings are distinct from the typed registry vocabulary.

The schema covers the registry, not lifecycle package manifests or
`bundled-assets.json`. Zod exports the structural definition to JSON Schema:
https://zod.dev/json-schema.

## Native launch capabilities

Native profiles use `commands` keyed by the `Platform` enum. There is no
per-game native-launch selector. `NativeCommand` and `LaunchProfile` are exported
from `@kitor/registry/schema`; launch enums come from `@kitor/registry` and are
also generated as Rust enums.

```json
{
  "commands": {
    "windows": {
      "program": "Game.exe",
      "required_files": ["data.bin"],
      "env": { "SteamAppId": "12345" }
    },
    "osx": {
      "root": "app_bundle",
      "bundle_name": "Game.app",
      "method": "app_bundle",
      "program": "Contents/MacOS/Game",
      "working_directory": "bundle_resources",
      "executable_files": ["Contents/MacOS/Game"]
    }
  }
}
```

- `method`: `executable` (default) runs the relative `program`; `app_bundle`
  opens the resolved bundle through `/usr/bin/open`, passing configured game
  arguments after `--args`. The declared program must exist in both modes.
- `root`: `game_directory` (default) uses the detected installation path;
  `app_bundle` accepts a bundle, a path inside its Contents, or a parent containing
  `bundle_name`. Bundle names are single `.app` directory names. Bundle roots
  require macOS. Case-insensitive lookup handles Windows-origin asset names.
- `working_directory`: `root` (default), `bundle_parent`, or `bundle_resources`.
  The latter two require an app-bundle root.
- `args` and `env` configure executable invocation. Bundle mode supports arguments
  but rejects environment settings, since LaunchServices does not reliably pass
  the opener process environment to the app; use executable mode when needed.
- `required_files`, `required_directories`, and `signatures` validate the edition
  before preparing a launch. A signature has a relative `path` and a `prefix`
  array of 1–4096 byte values. Monkey Island and DOTT use this for KAPL headers.
- `executable_files` restores only the owner-execute bit on Unix. All paths and
  prerequisites are checked first. Escaping paths, symlinks, and ambiguous
  case-insensitive aliases are rejected.
- `preparation` selects a custom native step only when configuration cannot
  express it. Currently only `grim_hebrew_preferences` remains: its binary
  settings format needs code. It is set only on Grim's patched Windows command.
- Profile-level `validate_on_import` opts into the same launch validation and
  permission repair before publishing a managed Steam download. Owlboy uses it
  to preserve its previous import checks; other downloads retain their flow.

The previous `native`, `native_game_id`, and `prepare_hebrew_preferences` fields
have been replaced in the checked-in registry. ScummVM preparation and
format-specific installation remains a separate concern. Native execution
uses `services/native_launch.rs`; standalone patch tools use that same path.

## Generic detection

`DetectionMode` has `patterns` and `layouts`; it contains no game identities.
Patterns retain the existing case-insensitive `unique_files` discovery. Layouts
are ordered alternatives, each requiring all of its evidence. Once layouts are
configured, a failed rule cannot fall back to a weak filename match.

```json
{
  "mode": "layouts",
  "layouts": [
    {
      "root": ".",
      "required_files": ["Game.exe", "Game_Data/app.info"],
      "file_checks": [
        {
          "kind": "text",
          "path": "Game_Data/app.info",
          "equals": "Studio\nGame",
          "normalization": "trim_crlf"
        }
      ]
    }
  ]
}
```

- `root` and `data` are relative paths; `.` or an empty value denotes the root.
  Required files/directories resolve case-insensitively and reject symlinks and
  ambiguous names. `data` chooses the detected installation/data directory.
- `ancestor` selects zero to three parent levels before resolving `root`.
  `selected_name` can restrict that rule to input folders such as `Resources`.
  Parent traversal is explicit and bounded; `..` in registry paths is rejected.
- `path_style` is `canonical` by default, or `preserve` when existing library paths
  must retain their spelling. Space Quest, Toonstruck, and Torin retain their
  previous path behavior.
- `file_checks` is a strongly typed discriminated union: `text` compares exact
  UTF-8 text or removes CR characters and trims outer whitespace; `prefix` checks
  bytes and an optional minimum file size; `digest` checks an accepted SHA-256 or
  MD5 value over the whole file or a bounded prefix, optionally with an exact
  file size; `size` requires a minimum file size. Hashes are streamed.
- `edition` labels `classic` or `remastered` rules for format-specific package
  tools. Those entry points select registry rules; they contain no matching code.
- Existing detection priority and additional scan subdirectories remain registry
  data. macOS GOG wrapper paths retain their existing discovery support.

Disco Elysium uses identifying `app.info` text plus complete platform assets.
Owlboy uses complete FNA layouts; Monkey Island and Tentacle use KAPL headers;
Space Quest retains exact known SHA-256 values; Torin retains its sized, 5000-byte
MD5 checks. The Space Quest JSON under `game_service/fixtures` is an independent
owned-test snapshot, not another runtime catalog.

Runtime implementation: `services/game_detection.rs`. Authoring types:
`DetectionLayout` and `DetectionFileCheck` from `@kitor/registry/schema`; mode,
digest, normalization, path-style, and edition enums from `@kitor/registry`.

## Signed desktop catalog

Kitor builds with `KITOR_REGISTRY_PUBLIC_KEY` accept an Ed25519-signed game
catalog. Set the GitHub Actions repository variable with that name to the raw
32-byte public key in standard base64. The production private key is stored in
Infisical (`prod /registry-signing`).

The signed registry also contains `steam_products` from
`kitor/src-tauri/data/steam_products.json` and per-game GOG product IDs and
`gog.direct_install` platform lists from the source registry. Steam recipes
specify application/depot IDs, platform, required files and import layout.
GOG uses authenticated English Windows offline installers; enable only the
verified client platforms. An empty platform list disables GOG direct install.
The signed snapshot also carries artwork keyed by game ID from the desktop
cover, banner, gallery and capture mappings. Only images on assets.kitor.click
are included. Kitor loads these mappings from the verified registry at startup
and after refreshing it. Missing categories fall back to bundled artwork.
To onboard new remote artwork, upload the images, update the mappings and sign
a new snapshot using the same publication process.

Older snapshots without the Steam field use the bundled recipes; older GOG
entries without the platform list use the previous capability rules.

1. Review and merge changes to `kitor/patches/registry.json` and/or the Steam recipe source in a PR to `v1`.
   Publish any referenced patch packages before listing them.
2. From a clean checkout of the reviewed `v1` commit, use the existing signer.
   Point `KITOR_REGISTRY_PRIVATE_KEY_FILE` at an owner-only temporary PEM file
   and compare the public key printed by the signer with the configured key.

   ```sh
   revision=$(( $(jq -er .revision games.signed.provenance.json) + 1 ))
   bun kitor/tools/sign_game_registry.ts "$revision" games.signed.json
   jq -n --argjson revision "$revision" --arg source_commit "$(git rev-parse HEAD)" \
     '{revision: $revision, source_commit: $source_commit}' > games.signed.provenance.json
   ```

3. Open a publication PR to `v1` with `games.signed.json` and
   `games.signed.provenance.json`. Review the source commit and the revision
   before merging. Remove the temporary PEM file after signing. To roll back,
   revert the readable registry through a PR and publish a higher revision.

The catalog migration PR must be merged with **Create a merge commit** to retain
the old publication commits in `v1` history. After the first stable app release
that fetches from `v1` reaches the update feed, confirm that the public `v1` URL
serves the reviewed signed catalog and that the latest `patch-registry` tip is
reachable from `v1`. Then delete `patch-registry` manually. Older apps can
continue using their cached or bundled catalogs. The legacy `registry.json`
and `builds.json` on `v1` are frozen snapshots for builds without a configured
signing key.

Set `"publish": false` on a patch in `kitor/patches/registry.json` to keep it
available in local development while omitting it from signed snapshots,
official desktop catalog results, and automatic package publication. If all
patches for a game are withheld, the public game entry is also omitted unless
`discover_without_patch` is enabled. Remove the flag or set it to `true` when
the patch is ready. This flag controls upcoming publications. Previously
published assets and legacy catalog entries remain public.
