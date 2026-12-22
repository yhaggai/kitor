#!/usr/bin/env bash
set -eo pipefail

auth_header="Authorization: Basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 -w0)"
echo "::add-mask::$auth_header"
unset GH_TOKEN
git_remote() {
  GIT_CONFIG_COUNT=1 \
    GIT_CONFIG_KEY_0=http.https://github.com/.extraheader \
    GIT_CONFIG_VALUE_0="$auth_header" git "$@"
}

branch=game-build-monitor
snapshot="$RUNNER_TEMP/game-builds.json"
previous="$RUNNER_TEMP/previous-game-builds.json"
remote_ref=$(git_remote ls-remote --heads origin "refs/heads/$branch")
if [[ -n "$remote_ref" ]]; then
  git_remote fetch origin "refs/heads/$branch:refs/remotes/origin/$branch"
  git show "origin/$branch:game-builds.json" > "$previous"
  node tools/game-build-monitor/monitor.mjs "$snapshot" "$previous"
  git switch -c "$branch" "origin/$branch"
else
  node tools/game-build-monitor/monitor.mjs "$snapshot"
  git switch --orphan "$branch"
fi
cp "$snapshot" game-builds.json
git add game-builds.json
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git commit -m 'Update game build monitor'
git_remote push origin "HEAD:refs/heads/$branch"
