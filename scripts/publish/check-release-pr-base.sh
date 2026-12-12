#!/usr/bin/env bash
set -euo pipefail

result=0

github() {
  gh api "repos/$GITHUB_REPOSITORY/$1"
}

check_release() {
  local pr=$1 target_branch=$2 expected_base=$3 queued_head=${4:-}
  local is_release number pr_head commit parents release_bases queued_tree commit_tree

  is_release=$(jq -r 'any(.labels[]; (.name | ascii_downcase) == "release")' <<< "$pr")
  if [[ "$is_release" != true ]]; then
    return
  fi

  number=$(jq -er '.number' <<< "$pr")
  pr_head=$(jq -er '.head.sha' <<< "$pr")
  commit=$(github "git/commits/$pr_head")
  parents=$(jq -r '.parents | map(.sha) | join(" ")' <<< "$commit")
  release_bases=$(jq -er '.message' <<< "$commit" | git interpret-trailers --parse | awk '/^Release-Base: /')
  commit_tree=$(jq -er '.tree.sha' <<< "$commit")
  queued_tree=$commit_tree
  if [[ -n "$queued_head" ]]; then
    queued_tree=$(git rev-parse "${queued_head}^{tree}")
  fi

  if [[ "$parents" == "$expected_base" && "$release_bases" == "Release-Base: $expected_base" &&
    "$commit_tree" == "$queued_tree" ]]; then
    return
  fi

  {
    printf 'Release PR #%s does not match its current base %s on %s.\n' "$number" "$expected_base" "$target_branch"
    printf '%s\n' 'From a clean checkout containing the release script, run it again:'
    printf '  bash scripts/publish/create-release-pr.sh'
    if [[ "$target_branch" != main ]]; then
      printf ' %q' "$target_branch"
    fi
    printf '\nThen close the stale PR #%s. If another PR is ahead in the queue, let it merge first.\n' "$number"
  } >&2
  result=1
}

check_queued_pr() {
  local number=$1 target_branch=$2 queued_head=$3 pr expected_base
  pr=$(github "pulls/$number")
  # The release script creates one commit, so the queued commit's first parent is its base.
  expected_base=$(git rev-parse "${queued_head}^1")
  check_release "$pr" "$target_branch" "$expected_base" "$queued_head"
}

check_queue() {
  local target_branch group_base group_head head_ref queue_prefix ref_prefix
  local head_number checked_numbers history refs head ref number

  target_branch=$(jq -er '.merge_group.base_ref | ltrimstr("refs/heads/")' "$GITHUB_EVENT_PATH")
  group_base=$(jq -er '.merge_group.base_sha' "$GITHUB_EVENT_PATH")
  group_head=$(jq -er '.merge_group.head_sha' "$GITHUB_EVENT_PATH")
  head_ref=$(jq -er '.merge_group.head_ref | ltrimstr("refs/heads/")' "$GITHUB_EVENT_PATH")
  queue_prefix="gh-readonly-queue/$target_branch/"
  ref_prefix="refs/remotes/origin/$queue_prefix"
  if [[ "$head_ref" != "$queue_prefix"* || ! "${head_ref#"$queue_prefix"}" =~ ^pr-([0-9]+)(-|$) ]]; then
    printf 'Cannot identify the PR for merge queue ref %s.\n' "$head_ref" >&2
    exit 1
  fi
  head_number=${BASH_REMATCH[1]}
  check_queued_pr "$head_number" "$target_branch" "$group_head"
  checked_numbers=" $head_number "

  # Check earlier PRs whose queue refs are on this group's first-parent history.
  history=$(git rev-list --first-parent "$group_base..$group_head")
  refs=$(git for-each-ref --format='%(objectname) %(refname)' "$ref_prefix")
  while read -r head ref; do
    if [[ "${ref#"$ref_prefix"}" =~ ^pr-([0-9]+)(-|$) ]]; then
      number=${BASH_REMATCH[1]}
      if [[ "$checked_numbers" != *" $number "* ]] && grep -Fxq -- "$head" <<< "$history"; then
        check_queued_pr "$number" "$target_branch" "$head"
        checked_numbers+="$number "
      fi
    fi
  done <<< "$refs"
}

if jq -e '.merge_group != null' "$GITHUB_EVENT_PATH" > /dev/null; then
  check_queue
else
  pr=$(jq -ec '.pull_request' "$GITHUB_EVENT_PATH")
  target_branch=$(jq -er '.base.ref' <<< "$pr")
  expected_base=$(git rev-parse "refs/remotes/origin/$target_branch")
  check_release "$pr" "$target_branch" "$expected_base"
fi

exit "$result"
