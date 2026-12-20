#!/usr/bin/env bash
# Measure what one session tool (a plugin with hooks or an MCP server) changes on the same task.
# Runs the task twice in a fresh folder, without and with the plugin, isolated from your installed plugins
# (--setting-sources project), and prints input tokens, output tokens, USD and reply size per arm.
# Usage: [RUNS=3] scripts/session-tool-gain.sh <plugin dir> <reply|code|big-output> [model, default sonnet]
# The plugin dir is a local copy of the tool, such as its folder under ~/.claude/plugins/cache. Nothing is installed.
# Each run is capped at $0.50 (--max-budget-usd); a task costs about $0.05 to $0.30 per arm on Sonnet.
set -euo pipefail
plugin="$(cd "${1:?usage: session-tool-gain.sh <plugin dir> <reply|code|big-output> [model]}" && pwd)"
task="${2:?task: reply, code or big-output}"
model="${3:-sonnet}"
here="$(cd "$(dirname "$0")" && pwd)"
prompt="$(cat "$here/gain-tasks/$task.md")"
tools=()
[ "$task" = big-output ] && tools=(--allowedTools "Read" "Grep" "Glob" "Bash(grep:*)" "Bash(wc:*)" "Bash(awk:*)" "Bash(sort:*)" "Bash(uniq:*)" "Bash(head:*)" "Bash(tail:*)" "mcp__plugin_context-mode_context-mode__*")

echo "| Arm | Input tokens | Output tokens | USD | Reply chars | Code lines | Turns |"
echo "|---|---|---|---|---|---|---|"
for run in $(seq "${RUNS:-1}"); do
for arm in without with; do
  work="$(mktemp -d)"
  # Same synthetic log in both arms: 3,000 lines, about 250 kB.
  [ "$task" = big-output ] && awk 'BEGIN { srand(7); for (i = 0; i < 3000; i++) { r = rand(); lvl = r < 0.05 ? "ERROR" : (r < 0.15 ? "WARN" : "INFO"); err = (rand() < 0.6) ? "upstream timeout after 30000 ms" : "db pool exhausted (max 20)"; printf "2026-12-19T%02d:%02d:%02d.%03dZ %s req=%06d path=/api/v1/orders/%d took=%dms %s\n", int(i/125), int(i/2)%60, i%60, i%1000, lvl, i, int(rand()*9000), int(rand()*rand()*4000), (lvl == "ERROR" ? err : "ok user-agent=Mozilla/5.0 (X11; Linux x86_64) region=eu-west-1 cache=miss") } }' > "$work/app.log"
  extra=()
  [ "$arm" = with ] && extra=(--plugin-dir "$plugin")
  out="$(cd "$work" && claude -p --setting-sources project --model "$model" --output-format json --no-session-persistence \
    --max-budget-usd 0.5 ${extra[@]+"${extra[@]}"} ${tools[@]+"${tools[@]}"} <<<"$prompt" 2>/dev/null || true)"
  rm -rf "$work"
  printf '%s' "$out" | jq -r --arg arm "$arm" '
    "| \($arm) | \(.usage | .input_tokens + .cache_read_input_tokens + .cache_creation_input_tokens) | \(.usage.output_tokens) | \(.total_cost_usd * 1000 | round / 1000) | \(.result | length) | \([.result | scan("```[a-z]*\n([\\s\\S]*?)```") | .[0] | split("\n") | map(select(test("\\S"))) | length] | add // 0) | \(.num_turns) |"' \
    || echo "| $arm | run failed | | | | | |"
done
done
echo "Model $model, $(claude --version | cut -d' ' -f1), $(date +%F). Plugin: $(jq -r '.name + " " + .version' "$plugin/.claude-plugin/plugin.json")."
