#!/usr/bin/env bash
# install.sh: installs the agents of package.json in .packages. Their install scripts run in the box too.
cd "$(dirname "$0")" && mkdir -p .packages && cp package.json .packages/
NET=1 ./sandbox.sh install bash -c 'cd .packages && npm install --no-audit --no-fund && npm rebuild cline'
