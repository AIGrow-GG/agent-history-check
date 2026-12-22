#!/usr/bin/env bash
# sandbox.sh <home> <command...>: runs a command with an empty home of its own and a fake key.
# Not a safe box yet: it hides /home, but not other folders, the network or this shell's environment.
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"; HOME_DIR="$KIT/.homes/$1"; shift; mkdir -p "$HOME_DIR" "$KIT/logs"
NODE_DIR="$(dirname "$(readlink -f "$(command -v node)")")"
exec bwrap --ro-bind / / --tmpfs /home --tmpfs /root --tmpfs /run/user --tmpfs /tmp --proc /proc --dev /dev \
  --bind "$KIT" /home/kit --bind "$HOME_DIR" /home/me --ro-bind "$NODE_DIR" /home/node \
  --clearenv --setenv BOOT "${BOOT:-20}" --setenv HOME /home/me --setenv TERM xterm-256color --setenv LANG C.UTF-8 \
  --setenv PATH "/home/kit/node_modules/.bin:/home/kit/bin:/home/kit/venv/bin:/home/node:/usr/bin:/bin" \
  --setenv ANTHROPIC_API_KEY sk-ant-local-0000 --setenv DISABLE_TELEMETRY 1 --setenv DO_NOT_TRACK 1 \
  --unshare-pid --die-with-parent --chdir /home/kit "$@"
