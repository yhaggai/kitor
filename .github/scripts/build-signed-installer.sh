#!/usr/bin/env bash
set -eo pipefail

if [[ -z "${TAURI_SIGNING_PRIVATE_KEY:-}" ]]; then
  echo "::error::TAURI_SIGNING_PRIVATE_KEY is missing from the configured credential store"
  exit 1
fi
if [[ "$RUNNER_OS" == macOS ]]; then
  for name in APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID; do
    if [[ -z "${!name}" ]]; then
      echo "::error::Configure $name for macOS release signing"
      exit 1
    fi
  done
fi
bun run tauri build --config src-tauri/tauri.release.conf.json --target "$BUILD_TARGET" --bundles "$BUILD_BUNDLES" -- --locked
