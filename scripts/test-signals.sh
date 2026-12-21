#!/usr/bin/env bash
# Self-check for skills/skills/signals.sh on a fixture transcript. Prints "ok" or the difference.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
mkdir -p "$dir/project"
big="$(printf 'x%.0s' $(seq 5000))"
hundred="$(printf 'y%.0s' $(seq 100))"
cat > "$dir/project/a.jsonl" <<EOF
{"type":"assistant","sessionId":"s0","timestamp":"2026-12-01T10:00:00Z","message":{"role":"assistant","content":[{"type":"text","text":"before the window"}]}}
{"type":"user","sessionId":"s1","timestamp":"2026-12-11T10:00:00Z","message":{"role":"user","content":"this is too long"}}
{"type":"user","sessionId":"s1","timestamp":"2026-12-11T10:00:01Z","message":{"role":"user","content":"<command-name>/shorter</command-name>"}}
{"type":"assistant","sessionId":"s1","timestamp":"2026-12-11T10:00:02Z","message":{"role":"assistant","content":[{"type":"text","text":"$hundred"},{"type":"tool_use","name":"Edit","input":{"new_string":"a\nb\nc"}}]}}
{"type":"user","sessionId":"s1","timestamp":"2026-12-11T10:00:03Z","message":{"role":"user","content":[{"type":"tool_result","content":"$big"},{"type":"tool_result","content":"short"}]}}
{"type":"assistant","sessionId":"s1","timestamp":"2026-12-11T10:00:04Z","message":{"role":"assistant","content":[{"type":"text","text":"$hundred"}]}}
{"type":"system","subtype":"compact_boundary","sessionId":"s1","timestamp":"2026-12-11T10:00:05Z"}
{"type":"assistant","sessionId":"s1","timestamp":"2026-12-11T10:0
EOF
want="sessions=1 tool_results=2 big_results=1 big_share=50% replies=2 reply_chars=100 compactions=1 too_long=1 edits=1 edit_lines=3"
got="$(SIGNALS_PROJECTS="$dir" skills/skills/signals.sh 2026-12-10 2026-12-12)"
if [ "$got" = "$want" ]; then echo ok; else printf 'want: %s\ngot:  %s\n' "$want" "$got"; exit 1; fi
