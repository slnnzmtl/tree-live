#!/usr/bin/env bash
# Get a new branch on the latest origin/main, in its own worktree under
# .claude/worktrees/, after checking that this Mac has what the checks need.
# Usage: start.sh <fix|feat|release>/<short-name>
# Prints the folder to work in on the last line.
set -euo pipefail

BRANCH="${1:?usage: start.sh <fix|feat|release>/<short-name>}"
[[ "$BRANCH" =~ ^(fix|feat|release)/[a-z0-9][a-z0-9.-]*$ ]] || {
  echo "The branch must look like fix/name, feat/name or release/2.1" >&2; exit 1; }
fail() { echo "Not started: $*" >&2; exit 1; }

[[ "$(uname -s)" == Darwin ]] || fail "the app and its renderer only build on a Mac."
[[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 22 ]] || fail "Node 22 or newer is needed."
xcrun --find clang++ >/dev/null 2>&1 || fail "install the Xcode Command Line Tools: xcode-select --install"
command -v ffmpeg >/dev/null || fail "ffmpeg is needed for the picture sheets: brew install ffmpeg"
[[ -n "${CHROMIUM:-}" ]] || compgen -G "$HOME/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell" >/dev/null \
  || fail "the page tests need Chromium: npx playwright install chromium-headless-shell"

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$(git -C "$HERE" rev-parse --path-format=absolute --git-common-dir)")"
TREE="$ROOT/.claude/worktrees/${BRANCH//\//-}"
git -C "$ROOT" fetch --quiet origin main
if git -C "$ROOT" show-ref --quiet "refs/heads/$BRANCH" \
  || [[ -n "$(git -C "$ROOT" ls-remote --heads origin "refs/heads/$BRANCH")" ]]; then
  fail "branch $BRANCH already exists; continue it (git worktree list) or pick another name."
fi
[[ ! -e "$TREE" ]] || fail "$TREE already exists; see what it holds, or pick another name."
git -C "$ROOT" worktree add --quiet --no-track -b "$BRANCH" "$TREE" origin/main

echo "On $BRANCH, based on $(git -C "$TREE" log -1 --format='%h %s')" >&2
echo "$TREE"
