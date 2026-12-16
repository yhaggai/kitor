# GitHub Actions credentials

GitHub Actions can read credentials from Infisical over GitHub OIDC. The workflows
use their existing GitHub secrets while `INFISICAL_CI_PROJECT_SLUG` is unset.
Store the credentials below in the Infisical project’s `prod` environment and set each identity
variable to the ID of a machine identity with read access to that folder.

| Infisical folder | GitHub identity variable | Keys | Workflows |
| --- | --- | --- | --- |
| `/signing` | `INFISICAL_SIGNING_IDENTITY_ID` | `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (if the key has a password) | `release-app.yml` |
| `/macos-signing` | `INFISICAL_MACOS_SIGNING_IDENTITY_ID` | `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_PASSWORD` | `release-app.yml` |
| `/monitor` | `INFISICAL_MONITOR_IDENTITY_ID` | `KITOR_MONITOR_CLOUDFLARE_TOKEN`, `KITOR_MONITOR_TRIGGER_TOKEN` | `refresh-build-dashboard.yml`, `check-steam-patch-files.yml` |
| `/steam` | `INFISICAL_STEAM_IDENTITY_ID` | `KITOR_STEAM_CLOUD_SESSION` | `check-steam-patch-files.yml` |
| `/descriptions` | `INFISICAL_DESCRIPTIONS_IDENTITY_ID` | `KITOR_DESCRIPTION_R2_TOKEN` | `publish-game-descriptions.yml` |
| `/pr-update` | `INFISICAL_PR_UPDATE_IDENTITY_ID` | `PR_BRANCH_UPDATE_TOKEN` | `update-pr-branches.yml` |

Configure the OIDC issuer as `https://token.actions.githubusercontent.com`
with the GitHub audience `https://github.com/yhaggai`. Bind the repository
claim to `yhaggai/kitor` and restrict access to the workflows and trusted refs
that actually need each identity. For the reusable dashboard workflow, match
`job_workflow_ref` as well as the caller. The patch publishing caller runs on
trusted branch pushes. Dashboard refreshes triggered by a published release
use a release tag, so grant access only for trusted release refs.
The PR updater uses `pull_request_target` on `v1` and runs base-branch code.
Release signing normally runs on `v1`. If macOS verification needs another
ref, explicitly authorize that trusted ref in the signing identities.

The [Contribution Worker](../tools/contribution-worker/README.md#pull-deployment-secrets-from-infisical)
uses its existing project and environment-specific OIDC configuration.
GitHub-generated `github.token` credentials and nonsecret GitHub variables
continue to come from GitHub.

Before enabling the Infisical migration, populate it from the original credential
sources. GitHub's API only returns stored secret names and timestamps. Copy the
existing Tauri signing key and its password from their secure source so installed
clients can continue verifying updates with the same public key. The monitor
credentials were previously documented in the Worker project's `prod` root.
Use provider-issued replacements when an original can be rotated safely.

After configuring all folders and identities, set `INFISICAL_CI_PROJECT_SLUG`
to the project slug. This enables Infisical without a code change. The workflows
fail if Infisical cannot supply their credentials. Verify each affected workflow
through its normal trigger. Clear the slug to roll back to the existing GitHub
secrets if verification fails.
Confirm both Contribution Worker environments and a signed macOS verification
build. Remove old GitHub repository and environment secret copies only after
their Infisical-backed runs succeed.
