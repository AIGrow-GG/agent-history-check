export ANTHROPIC_API_BASE="$URL" AIDER_ANALYTICS=false
turn(){ timeout 90 aider --model "anthropic/$M" --no-check-update --no-show-release-notes --no-gitignore --no-auto-commits --yes-always --no-show-model-warnings --restore-chat-history --no-stream --message "$2" notes.txt; }
