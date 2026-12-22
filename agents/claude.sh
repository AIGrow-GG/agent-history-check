export CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
turn(){ c=(); [ "$1" -gt 1 ] && c=(-c); timeout 90 claude "${c[@]}" -p "$2" --model "$M" --permission-mode acceptEdits --allowedTools "Bash Read"; }
