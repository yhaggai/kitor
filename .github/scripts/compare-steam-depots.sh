#!/usr/bin/env bash
set -eo pipefail

if [[ -z "$KITOR_STEAM_CLOUD_SESSION" || -z "$CLOUDFLARE_API_TOKEN" || -z "$CLOUDFLARE_ACCOUNT_ID" ]]; then
  echo "The cloud Steam runner credentials are missing."
  exit 1
fi
node tools/game-build-monitor/run-steam-checks.mjs
