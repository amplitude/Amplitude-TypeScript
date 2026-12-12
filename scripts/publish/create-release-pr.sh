#!/usr/bin/env bash
# Run from a clean checkout with dependencies installed and gh authenticated.
# Usage: create-release-pr.sh [base-branch] (defaults to main)
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Commit or stash your changes before creating a release PR." >&2
  exit 1
fi

# Use the local release tags to calculate versions.
base_branch="${1:-main}"
git fetch --no-tags --no-prune-tags origin "refs/heads/$base_branch:refs/remotes/origin/$base_branch"
branch="release/$(date -u +%Y%m%d)-$(node -p 'require("node:crypto").randomUUID()')"
git switch --no-track -c "$branch" "refs/remotes/origin/$base_branch"
base_commit=$(git rev-parse HEAD)

pnpm deploy:version --no-push --no-git-tag-version --allow-branch "$branch"

if [[ -z "$(git status --porcelain)" ]]; then
  echo "Lerna made no version changes. No release PR was created."
  exit 0
fi

git add -A
title="chore(release): publish"
git commit -m "$title" -m "Release-Base: $base_commit"

has_release_label=$(gh label list --search release --json name --jq 'any(.[]; .name == "release")')
if [[ "$has_release_label" == "false" ]]; then
  gh label create release
fi

git push --no-follow-tags --set-upstream origin "$branch"
gh pr create --base "$base_branch" --head "$branch" --title "$title" \
  --body "Version SDK packages and update changelogs with Lerna." --label release
