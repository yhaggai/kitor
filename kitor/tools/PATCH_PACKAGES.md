# Patch package validation

`build_patch_packages.ts` builds deterministic data archives from the exact
`Package`, `Plan`, `Change`, and `Source` schema consumed by
`src-tauri/src/services/patch_lifecycle.rs`. It does not compile executables,
execute publisher installers, install games, or certify game compatibility.

From the repository root:

```sh
bun test kitor/tools/build_patch_packages.test.ts
bun kitor/tools/build_patch_packages.ts --check patches-workspace/undertale/he/patch.json
bun kitor/tools/build_patch_packages.ts --output dist/patches patches-workspace/undertale/he/patch.json
bun kitor/tools/build_patch_packages.ts --universal --output dist/patches patches-workspace/undertale/he/patch.json
```

The default builds separate Windows and macOS ZIPs. `--universal` builds the
single filename expected by the current registry and validates all declared
platforms. Both required platforms must validate before artifacts are written.
Only the manifest and its referenced assets are included. Undeclared upstream
scripts, archives, and development files are excluded. Symlink assets, unsafe
portable paths, case collisions, missing files, and SHA256 mismatches fail.
Blocked or built-in-only entries must not have installable `patch.json` files;
pass only concrete installable manifests, never a provenance descriptor.

Installation uses Kitor's journaled lifecycle; uninstallation uses its recorded
selective restoration. Data-only copy patches need no compiler. BSDIFF plans
require Python 3 on the target; Xdelta plans require the declared hashed Windows
tool or `xdelta3` on macOS. Bundling a verified tool does not prove its native
compatibility, architecture, provenance, or functionality. Those facts belong in
each patch's provenance and require separate testing.

`validate-patch-packages.yml` schedules packaging checks and the existing native
Rust lifecycle fixture tests on Windows and macOS. Merely adding this workflow
does not mean those checks passed. Fixture success also does not replace testing
the patch against the actual supported edition of a game. No release is
published by this validation workflow.

The lightweight `lifecycle-harness` compiles the actual Rust lifecycle and registry
modules without Tauri. Run from the repository root; the runner selects the working directory
required by the existing module fixtures:

```sh
bun kitor/tools/run_lifecycle_tests.ts
```

Its additional test exercises real copy-only payload manifests on disposable
layouts: one original sentinel, all declared copied bytes, backup cardinality,
selective restoration/removal, and unrelated saves before/after installation.
Delta packages needing original game bytes are excluded from that additional
test, and the real Undertale archive test remains explicitly ignored by default.
Both platform plans on one host are not native validation of the other OS.

For explicitly staged single-platform candidates, use `--platform windows` or
`--platform osx` with that candidate manifest path. This builds only the declared
platform and never creates a missing-platform artifact; it cannot be combined
with `--universal`. Default builds still require both Windows and macOS.
A provenance sidecar marked `blocked`, `no_patch_required`, or `built_in` prevents
packaging; `packaged_unverified` is allowed for local work. A successful build
is not a publication approval.

Optional `licenses/` UTF-8 `.txt`, `.md`, or extensionless text files travel in
every archive without changing the install file plan. Symlinks and binary files
are rejected. Original and installed MD5 guards are supported for legacy
publishers; payload assets remain SHA256-verified.

The package builder automatically hydrates missing inputs from Cloudflare R2.
`patch-build-inputs.json` pins each file's SHA-256, size and content-addressed
bundle ranges. `hydrate_patch_inputs.ts` verifies every downloaded bundle and
restored file before an atomic install, and verifies existing local files.
The bundle endpoint is `https://assets.kitor.click/patch-build-inputs/v2/`.
Both CI workflows hydrate all inputs before running tests or publishing packages.

For a new or revised generated asset, use `register_patch_inputs.ts` to produce
new immutable bundles and update the pinned manifest and ignore list. Identical files, including the shared Windows `xdelta3.exe` decoder, reuse the same verified bundle ranges across games. Each package still receives its required copy of the decoder. Upload the
bundles to `kitor-assets/patch-build-inputs/v2/`, verify SHA-256 through the public
endpoint, and commit the manifest and ignore list. For example, run

```sh
bun kitor/tools/register_patch_inputs.ts --output dist/r2-inputs patches-workspace/<game>/he/payload/<file>
wrangler r2 object put kitor-assets/patch-build-inputs/v2/<sha256>.bin --remote --file dist/r2-inputs/<sha256>.bin
curl -fsSL https://assets.kitor.click/patch-build-inputs/v2/<sha256>.bin | shasum -a 256
```

Replace placeholders and verify the returned digest against the bundle filename.
Use `git rm --cached <file>` for any previously tracked generated input. Keep source code, editable
translation catalogs and licenses in Git. Do not commit generated binary inputs
or final ZIPs. The final package contains the declared runtime files and licenses.

Pushes to `v1`/`main`, pull requests, and manual dispatch build artifact-only
Windows/macOS packages plus Windows candidate archives. Tests and package builds
are required on every run. Uploading the ZIPs is optional: enable `upload_artifacts`
on a manual dispatch to retain `unverified-patch-builds-*` for one day. Requested
upload failures still fail that manual run; ordinary validation does not consume
artifact storage. Building packages never changes `release_ready` or publishes a release. Native CI fixtures do not certify gameplay or edition
compatibility. The public R2 endpoint also supports fork PRs without credentials.

PR package CI derives the affected game IDs from changed workspace paths,
registry and download-plan entries, and the R2 input manifest. Game-only
changes hydrate and validate the affected packages on both platforms. Shared
packaging, application, lifecycle, and CI infrastructure changes retain full
validation; manual workflow dispatch also runs the full suite.

To focus a local payload check, set `KITOR_PAYLOAD_GAME` to one game directory
name or comma-separated names. Leave it unset for the full copy payload suite.
`KITOR_SKIP_CANDIDATES=1` remains available for an explicit restricted local run.

`reconstruct` sources use the native bounded source-range decoder. Each recipe
pins the input SHA-256 (and optionally explicitly verified compatible inputs),
declares its exact output length, and contains only copy ranges and literal bytes.
The manifest also pins the recipe and final output SHA-256. No external runtime
is required. Tentacle direct-classic and optional Remastered extraction plans are
separate manifests; use `patch.remastered-source.json` for the latter.

Hebrew text proposals can use `patches-workspace/<game>/he/translations/<name>.json`
with a JSON object mapping source text or stable IDs to Hebrew strings. This path
also works for a game that does not have a patch manifest yet. Translation-only
PRs using this format, existing translation catalogs, or the supported subtitle
CSV format take the lightweight CI path. Packaged CSV changes need matching
manifest checksums. New package manifests, binary assets, and installer changes
run the full checks.
