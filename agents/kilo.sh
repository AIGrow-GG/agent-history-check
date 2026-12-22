mkdir -p ~/.config/kilo; printf '{"provider":{"anthropic":{"options":{"baseURL":"%s/v1","apiKey":"sk-ant-local-0000"},"models":{"claude-opus-5-6":{},"claude-sonnet-5-6":{}}}}}' "$URL" > ~/.config/kilo/kilo.json; cp ~/.config/kilo/kilo.json ~/.config/kilo/config.json
turn(){ c=(); [ "$1" -gt 1 ] && c=(-c); timeout 90 kilo run "${c[@]}" --auto -m "anthropic/$M" "$2"; }
