mkdir -p ~/.config/opencode; printf '{"$schema":"https://opencode.ai/config.json","provider":{"anthropic":{"options":{"baseURL":"%s/v1","apiKey":"sk-ant-local-0000"}}}}' "$URL" > ~/.config/opencode/opencode.json
turn(){ c=(); [ "$1" -gt 1 ] && c=(-c); timeout 90 opencode run --standalone "${c[@]}" --auto -m "anthropic/$M" "$2"; }
