#!/usr/bin/env bash
# Guard against accidentally installing a feature branch or a local edit.
# Use the fetched ref so a recovery operation needs no GitHub credentials.
set -euo pipefail
head=$(git rev-parse --verify HEAD)
main=$(git rev-parse --verify refs/remotes/origin/main)
changes=$(git status --porcelain --untracked-files=normal)
if [[ "$head" != "$main" || -n "$changes" ]]; then
  echo 'Install from a clean checkout of the fetched origin/main.' >&2
  exit 1
fi
