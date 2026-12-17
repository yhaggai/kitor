# Translation patch updates

## Version ownership

The registry describes available translations. It never changes the version recorded as installed. `kitor.db` contains the installed version and transaction path. The transaction's `manifest.json` records the installed version, language, `release_revision`, affected paths, original/installed hashes, and original backups. This durable manifest is authoritative; library loading reconciles a stale SQLite version after a crash.

Transaction storage is outside the game, under the app data directory's `patch-transactions/<installation-hash>/<transaction>/`. On macOS the current app identifier resolves under `~/Library/Application Support/haggai/`. The cached remote registry is `patch-registry.json` in the same app data directory.

`version` is a human-facing immutable release label (for example `1.2-kitor3`). `release_revision` is a positive, increasing integer **per game and language**, used for ordering. Existing packages/journals without the field are revision 0. Different game editions have different game IDs. Never compare arbitrary version labels alphabetically. Every published change, including a packaging-only fix, needs both a new version label and a higher revision. For a translation change, update the translator version portion; for a packaging fix, increment the `-kitorN` suffix.

## Publishing on GitHub

1. Update `patches-workspace/<game>/he/patch.json`: version, release_revision, filename, payload hashes and file plans. Keep plans for both Windows and macOS. Update the corresponding bundled registry entry when changing a bundled package; its version and revision must match that package.
2. Write `release-notes.md` alongside the manifest. Describe translation changes separately from packaging/runtime fixes. Record compatibility and native validation evidence in the existing provenance file; set `release_ready: true` only after the package is reviewed and validated on both platforms.
3. Open a PR. The existing validation workflow builds and tests both platforms. After a trusted push to `main` or `v1` passes that workflow, Deploy Patches checks out that exact validated SHA and runs `publish_patch_releases.ts`. GitHub `workflow_run` workflows must exist on the repository's default branch to trigger; land this workflow there before expecting automatic publication from another supported branch.
4. The publisher builds the deterministic package, creates a draft release tagged `patch-<game>-<language>-v<version>` at the validated commit, uploads the archive, verifies publication, and makes it public. An existing asset must match byte-for-byte; it is never overwritten. Failed draft uploads can be retried.
5. Once packages are published, merge the editable catalog changes into `v1`.
   The signed catalog workflow proposes a new snapshot in a publication PR.
   See the [signed desktop catalog instructions](../../tools/registry/README.md#signed-desktop-catalog).

Official app builds fetch `games.signed.json` from `v1` and verify its Ed25519
signature with the embedded public key. The app retains the last verified
catalog on network or validation failure. Downloads are checksum-checked, and
the manifest identity and revision must match the registry before installation.

## Updating safely

The user chooses **Update Translation** on a game card, which shows installed → available versions and release notes. There is no automatic installation. The update checks that current patch files and original backups are intact, rejects ownership conflicts, and builds the next translation against a sparse view of original files. Only affected files and declared decoder inputs are copied, never the whole game directory.

A nested `pending-update` journal records the union of paths affected by the old and new translations. Its backups contain the previous working contents; a separate originals directory contains the original-game baseline for future uninstall. Removed patch-created files disappear and originals no longer modified by the new translation are restored. Saves and unrelated files are left alone. File-to-directory migrations are rejected rather than guessed.

The active manifest is replaced atomically only after the new files verify. Before this commit, failure or interruption rolls back to the previous translation. After it, recovery retains the new translation and reconciles SQLite. Recovery occurs on library load, verification, retry and uninstall. Unknown later edits or missing backups stop recovery and preserve its files for repair; Kitor never silently overwrites them. Cleanup is detached atomically so an interruption while deleting temporary recovery data cannot corrupt recovery state.

Original backup generations are retained conservatively. The temporary previous-translation snapshot is removed after a successful commit; there is no user-facing downgrade/rollback history. Updates require additional disk space for affected originals, staged outputs and rollback snapshots. Close the game before updating; external launchers cannot be locked by Kitor.

## Verification

Run from the repository root:

```sh
bun test kitor/tools/*.test.ts
bun kitor/tools/run_lifecycle_tests.ts
```

Update fixtures cover both platform plans, multi-version updates, immutable originals, obsolete files, selective uninstall, payload corruption, missing backups, externally changed files, partial apply failure, interruption before/after commit, recovery conflicts and retry. Native Windows/macOS CI runs these same backend tests; fixtures do not establish gameplay compatibility for each translation release.

## Private downloads

Settings → Private patch downloads accepts a fine-grained personal access token scoped to `yhaggai/kitor` with Contents: read-only. Access is verified before storing it in the OS credential store (macOS Keychain, Windows Credential Manager, or Linux Secret Service). Only the saved/not-saved status is returned to the UI; the token is never read back into the frontend, stored in SQLite, or logged. Users can replace or remove it. The token survives app restarts but stops working if GitHub expires or revokes it.

Registry fetches use the Contents API; patch downloads resolve release asset IDs and use the asset API with `application/octet-stream`. Authentication is restricted to this repository on `api.github.com`. Redirects to GitHub asset hosts carry no Authorization header. The application does not invoke `gh` as a download fallback. Publication automation still uses CI's GitHub credentials and retains its separate release-readiness gates.
