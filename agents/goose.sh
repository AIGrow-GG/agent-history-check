export GOOSE_PROVIDER=anthropic GOOSE_MODEL="$M" ANTHROPIC_HOST="$URL" GOOSE_MODE=auto GOOSE_DISABLE_KEYRING=1 GOOSE_TELEMETRY_ENABLED=false
turn(){ c=(-n one); [ "$1" -gt 1 ] && c=(-n one -r); timeout 90 goose run "${c[@]}" --with-builtin developer -t "$2"; }
