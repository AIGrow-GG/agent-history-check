mkdir -p ~/.qwen; export ANTHROPIC_BASE_URL="$URL" ANTHROPIC_MODEL="$M"
turn(){ c=(); [ "$1" -gt 1 ] && c=(-c); timeout 90 qwen "${c[@]}" --auth-type anthropic -m "$M" --yolo -p "$2"; }
