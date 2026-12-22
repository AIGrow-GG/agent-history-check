#!/usr/bin/env bash
# all.sh [agent...]: two live sessions, one control and two resumed conversations per agent, one at a time.
cd "$(dirname "$0")"
for a in ${@:-claude pi opencode goose crush kilo qwen cn cline}; do
  for p in 1 2; do ./sandbox.sh "live-$a" bash live.sh "$a" claude-opus-5-6 $p; done
  ./sandbox.sh "live-$a" bash live.sh "$a" claude-opus-5-6 3 still
  [ "$a" = cline ] || for p in 1 2; do ./sandbox.sh "resume-$a" bash resume.sh "$a" claude-opus-5-6 $p; done
done
node report.mjs logs
