#!/usr/bin/env bash
# For use in command substitution in trusted main workflows only.
set -euo pipefail
[[ ! -t 1 && ( "$1" == staging.immuneroutes.org || "$1" == www.immuneroutes.org ) ]]
printf 'Authorization: bearer %s\n' "${ACTIONS_ID_TOKEN_REQUEST_TOKEN:?}" |
  curl -fsS --header @- --max-time 10 --proto '=https' \
    "${ACTIONS_ID_TOKEN_REQUEST_URL:?}&audience=https://$1/readyz" |
  jq -er '.value | strings | select(test("^[a-zA-Z0-9_-]+[.][a-zA-Z0-9_-]+[.][a-zA-Z0-9_-]+$"))'
