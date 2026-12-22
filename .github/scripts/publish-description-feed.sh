#!/usr/bin/env bash
set -eo pipefail

if [[ -z "$CLOUDFLARE_ACCOUNT_ID" || -z "$CLOUDFLARE_API_TOKEN" ]]; then
  echo "::error::Set CLOUDFLARE_ACCOUNT_ID in GitHub and KITOR_DESCRIPTION_R2_TOKEN in the configured credential store to publish the description feed."
  exit 1
fi
tools/ci-wrangler/node_modules/.bin/wrangler r2 object put kitor-assets/catalog/game-descriptions-v1.json \
  --remote --file game-descriptions-v1.json \
  --content-type 'application/json; charset=utf-8' --cache-control 'public, max-age=300'
