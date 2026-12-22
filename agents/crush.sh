mkdir -p ~/.config/crush; printf '{"providers":{"anthropic":{"base_url":"%s","api_key":"sk-ant-local-0000"}},"models":{"large":{"provider":"anthropic","model":"%s"},"small":{"provider":"anthropic","model":"%s"}},"options":{"disable_metrics":true}}' "$URL" "$M" "$M" > ~/.config/crush/crush.json
turn(){ c=(); [ "$1" -gt 1 ] && c=(--continue); timeout 90 crush run --quiet "${c[@]}" "$2"; }
