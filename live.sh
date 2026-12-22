#!/usr/bin/env bash
# live.sh <agent> <model> [pass] [still]: the same three questions in one open terminal session.
# "still" is the control: it asks the same questions and changes no file.
export STILL="${4:-}"; NAME="live${3:-1}$STILL-$1"; . /home/kit/setup.sh
export BOOT="${BOOT:-20}"
case $AGENT in
 claude) printf '{"hasCompletedOnboarding":true,"theme":"dark","customApiKeyResponses":{"approved":["sk-ant-local-0000"]},"projects":{"%s":{"hasTrustDialogAccepted":true,"hasCompletedProjectOnboarding":true}}}' "$W" > ~/.claude.json; C=(claude --model "$M" --permission-mode acceptEdits --allowedTools "Bash Read");;
 pi) C=(pi --provider anthropic --model "$M" --approve);;
 opencode) printf '{"$schema":"https://opencode.ai/config.json","permission":"allow","model":"anthropic/%s","provider":{"anthropic":{"options":{"baseURL":"%s/v1","apiKey":"sk-ant-local-0000"}}}}' "$M" "$URL" > ~/.config/opencode/opencode.json; C=(opencode --standalone --auto);;
 goose) C=(goose session --with-builtin developer);;
 crush) C=(crush --yolo);;
 kilo) printf '{"permission":"allow","provider":{"anthropic":{"options":{"baseURL":"%s/v1","apiKey":"sk-ant-local-0000"},"models":{"claude-opus-5-6":{},"claude-sonnet-5-6":{}}}}}' "$URL" > ~/.config/kilo/kilo.json; C=(kilo -m "anthropic/$M");;
 qwen) C=(qwen --auth-type anthropic -m "$M" --yolo);;
 cline) C=(cline -i -P anthropic -m "$M" --auto-approve true);;
 cn) C=(cn --config ~/.continue/config.yaml --auto);;
esac
timeout 200 python3 "$KIT/tui.py" "$LOG" "$W" "${C[@]}" >> "$OUT" 2>&1
