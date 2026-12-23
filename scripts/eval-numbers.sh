#!/usr/bin/env bash
# Run the eval suite, then print score, time, tokens and USD per case from each run's own trace.
# Usage: scripts/eval-numbers.sh [more claude plugin eval flags, such as --case anim-jank or -j 4]
# A run costs about $0.20 to $0.25 with the judge, a full pass of 58 about $9; the default cap below stops at $12, so raise it for --runs 3.
# To compare two variants, pass --runs 3: the judge is not deterministic.
set -euo pipefail
cd "$(dirname "$0")/.."
out="evals/results/numbers-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
# A run lasts under a minute: the 5-minute cache costs less to write than the 1-hour one a subscription gets.
export FORCE_PROMPT_CACHING_5M=1
claude plugin eval . --runs 1 --no-publish --trust-plugin --keep-temp --judge-model sonnet --ablation none --scaffold \
  --max-cost-usd 12 --allow-tools "Read(/$PWD/**)" --json "$out/result.json" --output-dir "$out" "$@" || true

echo "| Case | Score | Time to the prompt | Written to cache | Read from cache | Output tokens | USD |"
echo "|---|---|---|---|---|---|---|"
jq -r '.cases[] | .name as $n | .arms.with | to_entries[] | [$n + " " + (.key + 1 | tostring), (((.value.score // 0) * 100 | round | tostring) + "%"), (.value.tracePath // "none")] | @tsv' "$out/result.json" |
  while IFS=$'\t' read -r name score trace; do
    # A case that crashed has no trace: say so and go on, so the table and the cleanup reach every case.
    [ -f "$trace" ] || { echo "| $name | $score | no trace | | | | |"; continue; }
    jq -r --arg n "$name" --arg s "$score" 'select(.type == "result") |
      "| \($n) | \($s) | \(.duration_ms / 100 | round / 10) s | \([.modelUsage[] | .cacheCreationInputTokens] | add) | \([.modelUsage[] | .cacheReadInputTokens] | add) | \([.modelUsage[] | .outputTokens] | add) | \(.total_cost_usd * 1000 | round / 1000) |"' "$trace"
    # The kept run folder is sealed (mode 000); open it, then delete it once its numbers are printed.
    dir="${trace%/out/trace.jsonl}"
    chmod -R u+rwx "$dir" 2>/dev/null || true
    rm -rf "$dir"
  done
jq -r '"Overall \(.aggregates.overallScore * 1000 | round / 10)%, $\(.costUsd * 100 | round / 100) with the judge. Full result: '"$out"'/result.json"' "$out/result.json"
jq -r 'select(.partial) | "PARTIAL: \(.partialReason // "stopped early"). \([.cases[] | select((.arms.with | length) == 0)] | length) cases never ran."' "$out/result.json"
