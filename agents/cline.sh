export CLINE_TRUST_WORKSPACE=1
mkdir -p ~/.cline/data/settings; printf '{"version":1,"lastUsedProvider":"anthropic","modes":{},"providers":{"anthropic":{"settings":{"provider":"anthropic","model":"%s","apiKey":"sk-ant-local-0000","baseUrl":"%s/v1"},"updatedAt":"2026-12-22T00:00:00.000Z","tokenSource":"manual"}}}' "$M" "$URL" > ~/.cline/data/settings/providers.json
turn(){ [ "$1" = 1 ] && timeout 120 python3 "$KIT/tui.py" "$LOG" "$PWD" cline -i -P anthropic -m "$M" --auto-approve true; }
