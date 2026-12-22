#!/usr/bin/env bash
# sandbox.sh <home> <command...>: runs a command in a box with an empty home of its own and a fake key.
# The agents run shell commands without asking, so the box starts from an empty root: it sees the
# system's programs, this kit read-only, its own home and logs/, and has no network but its own.
# NET=1 is for install.sh alone: it gives the box your network and one writable folder, .packages.
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"; HOME_DIR="$KIT/.homes/$1"; shift
mkdir -p "$HOME_DIR" "$KIT/logs" "$KIT/.packages" "$KIT/bin"
NODE="$(readlink -f "$(command -v node)")"; NPM="$(dirname "$(dirname "$NODE")")/lib/node_modules/npm"
BOX=(--ro-bind /usr /usr --tmpfs /usr/local --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64
  --proc /proc --dev /dev --tmpfs /tmp --tmpfs /home --dir /etc
  --ro-bind "$KIT" /home/kit --bind "$KIT/logs" /home/kit/logs --bind "$HOME_DIR" /home/me
  --ro-bind "$NODE" /opt/node/bin/node --ro-bind-try "$NPM" /opt/node/lib/node_modules/npm
  --symlink ../lib/node_modules/npm/bin/npm-cli.js /opt/node/bin/npm)
for f in ld.so.cache alternatives nsswitch.conf ssl/certs ssl/openssl.cnf; do BOX+=(--ro-bind-try "/etc/$f" "/etc/$f"); done
if [ "${NET:-}" = 1 ]; then BOX+=(--ro-bind-try /etc/resolv.conf /etc/resolv.conf --bind "$KIT/.packages" /home/kit/.packages --unshare-all --share-net); else BOX+=(--unshare-all); fi
# bwrap stays in the box as process 1, where its own environment can be read: it gets none of yours.
exec env -i PATH=/usr/bin:/bin bwrap "${BOX[@]}" --clearenv --setenv HOME /home/me --setenv USER me \
  --setenv TERM xterm-256color --setenv LANG C.UTF-8 --setenv BOOT "${BOOT:-20}" \
  --setenv PATH "/home/kit/.packages/node_modules/.bin:/home/kit/bin:/home/kit/venv/bin:/opt/node/bin:/usr/bin:/bin" \
  --setenv ANTHROPIC_API_KEY sk-ant-local-0000 --setenv DISABLE_TELEMETRY 1 --setenv DO_NOT_TRACK 1 \
  --hostname box --new-session --die-with-parent --chdir /home/kit "$@"
