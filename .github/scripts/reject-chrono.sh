#!/usr/bin/env bash
set -eo pipefail

cargo tree --locked --all-features --target all --edges normal,build,dev --prefix none --format '{p}' > dependencies.txt
if grep -Eq '^chrono v' dependencies.txt; then
  echo '::error::Chrono is a build dependency. Remove it before relying on the optional-dependency advisory exception.'
  exit 1
fi
