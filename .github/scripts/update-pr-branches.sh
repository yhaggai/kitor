#!/usr/bin/env bash
set -euo pipefail
repo="repos/$GITHUB_REPOSITORY"
base_sha=$(gh api "$repo/git/ref/heads/v1" --jq '.object.sha')
prs=$(gh api --paginate "$repo/pulls?state=open&base=v1&per_page=100" \
  --jq '.[] | select(.head.repo.id == .base.repo.id) | [.number, .head.sha] | @tsv')

failed=0
while IFS=$'\t' read -r number head_sha; do
  # Sweep all open branches because concurrency can coalesce pending events.
  if [[ -z "$number" ]]; then
    continue
  fi

  behind=$(gh api "$repo/compare/$base_sha...$head_sha" --jq '.behind_by')
  if [[ "$behind" == 0 ]]; then
    continue
  fi

  update_args=(--silent --method PUT "$repo/pulls/$number/update-branch" -f expected_head_sha="$head_sha")
  # Prefer the configured credential so downstream checks run automatically.
  if [[ -n "${UPDATE_TOKEN:-}" ]]; then
    if error=$(GH_TOKEN="$UPDATE_TOKEN" gh api "${update_args[@]}" 2>&1); then
      continue
    fi
    case "$error" in
      *"HTTP 401"*|*"HTTP 403"*)
        echo "::warning::PR_BRANCH_UPDATE_TOKEN rejected for #$number. Check Contents and Pull requests write permissions."
        ;;
      *)
        echo "::error::Could not update #$number. $error"
        failed=1
        continue
        ;;
    esac
  fi

  if gh api "${update_args[@]}"; then
    echo "::warning::Updated #$number with GITHUB_TOKEN. PR checks may require approval."
  else
    echo "::error::GitHub could not update pull request #$number. Check the API error above."
    failed=1
  fi
done <<< "$prs"
exit "$failed"
