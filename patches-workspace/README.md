# Owned-game patch workspace

Ownership snapshot: 25 October 2026. All 28 catalog matches are represented here.

Installable packages are indexed in the Kitor registry. New packages are published as unverified prereleases; game-specific Windows/macOS gameplay validation remains outstanding. Some entries need manual selection/detection support, and modern games must be launched through Steam/GOG.

## Layout

Patch payloads, reconstruction recipes, build sources, and provenance belong under `patches-workspace/<game>/`. The legacy MI1 installer is retained under `monkey-se/he/legacy/MI1-heb-patch/`. Grim Fandango prototype tools are grouped under `grim-fandango-remastered/he/prototype/{windows,macos}/`. Shared native Monkey Island build tools live in `monkey-se-native/he/prototype/`; MI2 links to them. App catalog metadata and purchase guides remain under `kitor/patches/`; generated archives remain under ignored `dist/`.

## Beta translation catalogs

The [contribution catalog index](../kitor/contribution-catalogs.json) gives Kitor
and the contribution Worker the repository path and column names for each
catalog. Each linked CSV below is the editable text input for its patch
builder. Build outputs and historical drafts are kept separately.

Edit the Hebrew columns in these source files, keeping row IDs, original text,
and game formatting tokens intact. The linked build notes explain how to turn
a catalog change into a patch using a supported copy of the game.

| Game                      | Editable CSV                                                                                          | Build notes                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Chains of Satinav         | [Hebrew CSV](chains-of-satinav/he/translation-catalog.csv)                                            | [Build notes](chains-of-satinav/README.md)                                |
| The First Tree            | [Subtitles and interface](the-first-tree/he/the-first-tree-contributions.csv)                         | [Build notes](the-first-tree/he/README.md)                                |
| Undertale                 | [Regular](undertale/he/translation-catalog.csv), [niqqud](undertale/he-nikud/translation-catalog.csv) | [Regular](undertale/he/README.md), [niqqud](undertale/he-nikud/README.md) |
| Nelly Cootalot            | [Pointed Hebrew subtitles](nelly-cootalot/he/translation-catalog.csv)                                 | [Build notes](nelly-cootalot/he/README.md)                                |
| Owlboy                    | [Regular and niqqud](owlboy/he/source/translations/catalog.csv)                                       | [Build notes](owlboy/he/README.md)                                        |
| Disco Elysium             | [Dialogue and interface](disco-elysium/he/translations.csv)                                           | [Build notes](disco-elysium/he/README.md)                                 |
| Moomin: Midsummer Madness | [Regular and niqqud text](moomin-midsummer-madness/he/catalog.csv)                                    | [Build notes](moomin-midsummer-madness/he/README.md)                      |
| Open Roads (Windows beta) | [Dialogue and choices](open-roads/he/translation-catalog.csv)                                         | [Build notes](open-roads/he/DIALOGUE.md)                                  |
| Space Quest 6 (prototype) | [Messages](sq6/he/translation-catalog.csv)                                                            | [Build notes](sq6/he/README.md)                                           |
| Chaos on Deponia          | [Dialogue, interface and hints](chaos-on-deponia/he/translation-catalog.csv)                          | [Build notes](chaos-on-deponia/he/README.md)                              |

## Contract

Every releasable patch needs Windows and macOS artifacts, a declared file plan, source hashes, edition/dependency information, and selective install/uninstall through Kitor. Back up only affected existing files; restore those originals and remove patch-created files. Never copy or clear the entire game directory. See [specification.json](specification.json).

Portable data packages use Kitor and the appropriate native game/ScummVM runtime; packaging a ZIP does not compile a new native installer. Dependencies and exceptions live in each provenance.json.

## Inventory

| #   | Game                                                                            | Owned on   | Status                                                             |
| --- | ------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| 1   | [Simon The sorcerer 25th Ann. edition](simon1-25th/he/provenance.json)          | gog        | Hebrew built in; no external patch                                 |
| 4   | [The Secret of Monkey Island](monkey-se/he/provenance.json)                     | gog        | Windows + macOS packages; gameplay unverified                      |
| 5   | [Monkey Island 2: LeChuck's Revenge](monkey2-se/he/provenance.json)             | steam      | Windows + macOS packages; gameplay unverified                      |
| 16  | [Police Quest: In Pursuit of the Death Angel](pq1/he/provenance.json)           | steam      | Windows + macOS packages; gameplay unverified                      |
| 17  | [Space Quest: The Sarien Encounter (VGA)](sq1sci/he/provenance.json)            | steam      | Windows + macOS packages; gameplay unverified                      |
| 18  | [Space Quest III: The Pirates of Pestulon](sq3/he/provenance.json)              | steam, gog | Windows + macOS packages; gameplay unverified                      |
| 19  | [Torin's Passage](torin/he/provenance.json)                                     | gog        | Windows + macOS packages; gameplay unverified                      |
| 22  | [The Stanley Parable (2013)](stanley-parable/he/provenance.json)                | steam      | Windows candidate; macOS pending                                   |
| 27  | [The Legend of Kyrandia (Book One)](kyra1-cd/he/provenance.json)                | gog        | Windows + macOS packages; gameplay unverified                      |
| 36  | [Tesla Effect: A Tex Murphy Adventure](tesla-effect/he/provenance.json)         | steam      | Windows candidate; macOS pending                                   |
| 39  | [She Sees Red - Interactive Movie](she-sees-red/he/provenance.json)             | steam      | Hebrew built in; no external patch                                 |
| 68  | [Spy Fox In Dry Cereal](spyfox/he/provenance.json)                              | steam      | Windows + macOS packages; gameplay unverified                      |
| 69  | [Pajama Sam: No Need to Hide When It's Dark Outside](pajama/he/provenance.json) | gog        | Windows + macOS packages; gameplay unverified                      |
| 72  | [Space Quest V: The Next Mutation](sq5/he/provenance.json)                      | steam      | Windows + macOS packages; gameplay unverified                      |
| 75  | [The Vanishing of Ethan Carter](ethan-carter/he/provenance.json)                | steam      | Windows candidate; macOS pending                                   |
| 76  | [Toonstruck](toonstruck/he/provenance.json)                                     | gog        | Windows + macOS packages; gameplay unverified                      |
| 77  | [Life is Strange Episode 1-3](life-is-strange/he/provenance.json)               | steam      | Windows candidate; macOS pending                                   |
| 87  | [Portal 2](portal2/he/provenance.json)                                          | steam      | Experimental Windows candidate; macOS pending                      |
| 90  | [Gobliins 2: The Prince Buffoon](gob2/he/provenance.json)                       | gog        | Windows + macOS packages; gameplay unverified                      |
| 97  | [The Shivah](shivah/he/provenance.json)                                         | steam      | Owned edition incompatible with catalog patch                      |
| 99  | [The Journey Down](journey-down1/he/provenance.json)                            | steam      | Windows candidate; macOS pending                                   |
| 107 | [The Longest Journey](tlj/he/provenance.json)                                   | steam, gog | Windows + macOS packages; gameplay unverified                      |
| 112 | [Beneath A Steel Sky](sky/he/provenance.json)                                   | gog        | Windows + macOS packages; gameplay unverified                      |
| 121 | [Kathy Rain: Director's Cut](kathy-rain-dc/he/provenance.json)                  | steam      | Windows candidate; macOS pending                                   |
| 130 | [Space Quest II: Vohaul's Revenge](sq2/he/provenance.json)                      | steam, gog | Windows + macOS packages; gameplay unverified                      |
| 136 | [Space Quest 1: The Sarien Encounter (EGA)](sq1/he/provenance.json)             | gog        | Windows + macOS packages; gameplay unverified                      |
| 160 | [The Drifter](drifter/he/provenance.json)                                       | steam      | Bundled Windows + macOS; gameplay unverified                       |
| 164 | [Gemini Rue](gemini-rue/he/README.md)                                           | steam      | Steam Windows and macOS packages, opening scenes verified on macOS |

## Build and verification

Run from the repository root:

```sh
bun kitor/tools/build_patch_packages.ts patches-workspace/<game>/he/patch.json --output dist/patches
bun kitor/tools/build_patch_packages.ts patches-workspace/<game>/he/patch.windows.candidate.json --platform windows --output dist/patches
bun test kitor/tools/*.test.ts
bun kitor/tools/run_lifecycle_tests.ts --nocapture
bun kitor/tools/update_owned_patch_catalog.ts
```

The [machine-readable inventory](owned-catalog.json) records local artifact paths and SHA-256 hashes. The [validation record](validation.json) distinguishes fixture results from native gameplay checks.

Generated patch assets are excluded from Git and hydrated automatically from SHA-256-pinned Cloudflare R2 bundles by the package builder. Run `bun kitor/tools/hydrate_patch_inputs.ts` before working with standalone game builders or tests. See [patch build inputs](../kitor/tools/PATCH_PACKAGES.md) for publishing new immutable inputs. CI builds both dual-platform packages and Windows candidates.

Release automation requires explicit release_ready=true in provenance.json and validated dual-platform manifests. All imported entries remain false. Raw upstream installers and ownership metadata are excluded from release ZIPs.

## Original Owlboy translation

[Owlboy Hebrew](owlboy/he/README.md) is imported from the separately published
`yhaggai/owlboy-hebrew` source repository. Its full 4,537-entry translation and
corrected flag are packaged as a macOS candidate at
`owlboy/he/patch.osx.candidate.json`. Windows edition validation remains pending.

## OXENFREE

[Hebrew unlock for Steam build 21724823](oxenfree/he/README.md) activates the shipped localization on Windows and macOS.
See [Runaway Hebrew catalogs and rebuild instructions](runaway/he/README.md#editable-catalogs) for the local Steam Windows edition running under the patched macOS ScummVM build.
