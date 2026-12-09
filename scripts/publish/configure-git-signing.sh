#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${RELEASE_SSH_SIGNING_KEY:-}" ]]; then
  echo "::error::Set RELEASE_SSH_SIGNING_KEY to the release account's OpenSSH private signing key."
  exit 1
fi

key_file=$1
umask 077
printf '%s\n' "$RELEASE_SSH_SIGNING_KEY" > "$key_file"
ssh-keygen -y -P '' -f "$key_file" >/dev/null

git config --local gpg.format ssh
git config --local user.signingkey "$key_file"
