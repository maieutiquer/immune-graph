#!/usr/bin/env bash
# Bootstrap CI before Node or pnpm is installed. Never source Dockerfile text.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -nE 's/^FROM node:([0-9]+\.[0-9]+\.[0-9]+)-trixie-slim@sha256:[0-9a-f]{64} AS node-base$/\1/p' Dockerfile)
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ || "${version%%.*}" != "$(cat .node-version)" ]]; then
  echo 'Expected one digest-pinned Node builder on the major in .node-version.' >&2
  exit 1
fi
printf '%s\n' "$version"
