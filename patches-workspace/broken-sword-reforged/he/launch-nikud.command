#!/bin/zsh
set -eu
export ASDF_NODEJS_VERSION=24.10.0
if [[ ! -d "$HOME/Library/Caches/kitor-bs1r/nikud-6" ]]; then
  cd "${0:A:h}"
  npm ci
  npm run typecheck
  npm run nikud
  NIKUD=1 node stage.ts
fi
cd "$HOME/Library/Caches/kitor-bs1r/nikud-6"
export SteamAppId=2544110 SteamGameId=2544110
exec ./BS1R.app/Contents/MacOS/BS1R --window
