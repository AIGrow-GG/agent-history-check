# Sourced by live.sh and resume.sh: a small git project, the stand-in API and the agent's settings.
AGENT="$1"; M="$2"; KIT=/home/kit; PORT=8898; export URL="http://127.0.0.1:$PORT"
LOG="$KIT/logs/$NAME.jsonl"; OUT="$KIT/logs/$NAME.out"; : > "$LOG"; : > "$OUT"
W=/home/me/project; rm -rf "$W"; mkdir -p "$W"; cd "$W"
printf 'alpha beta gamma\n' > notes.txt
printf '# Rules\nUse plain English.\n' | tee AGENTS.md > CLAUDE.md
git init -q; git config user.name a; git config user.email a@example.com; git add -A; git commit -qm start
node "$KIT/mock.mjs" "$PORT" "$LOG" & MOCK=$!; trap 'kill $MOCK' EXIT; sleep 1
export ANTHROPIC_BASE_URL="$URL"
. "$KIT/agents/$AGENT.sh"
