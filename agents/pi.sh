mkdir -p ~/.pi/agent; printf '{"providers":{"anthropic":{"baseUrl":"%s"}}}' "$URL" > ~/.pi/agent/models.json
turn(){ c=(); [ "$1" -gt 1 ] && c=(-c); timeout 90 pi "${c[@]}" -p "$2" --provider anthropic --model "$M" --approve; }
