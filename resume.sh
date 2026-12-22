#!/usr/bin/env bash
# resume.sh <agent> <model> [pass]: three questions, each in a new process that resumes the conversation.
NAME="resume${3:-1}-$1"; . /home/kit/setup.sh
ask() { echo "### $1" >> "$OUT"; ( turn "$1" "$2" ) >> "$OUT" 2>&1 < /dev/null; }
ask 1 "What is the first word in notes.txt?"
printf 'delta\n' > added.txt
ask 2 "And is there a second file with words in it?"
printf '# Rules\nUse plain English.\nAnswer in one sentence.\n' | tee AGENTS.md > CLAUDE.md
ask 3 "Thanks. What is the first word in notes.txt again?"
