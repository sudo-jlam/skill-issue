#!/usr/bin/env bash
# Run the eval suite, then print score, time, tokens and USD per case from each run's own trace.
# Usage: scripts/eval-numbers.sh [more claude plugin eval flags, such as --case anim-jank or -j 4]
# Each case costs about $0.15 with the judge; the default cap below stops the run at $5.
set -euo pipefail
cd "$(dirname "$0")/.."
out="evals/results/numbers-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
claude plugin eval . --runs 1 --no-publish --trust-plugin --keep-temp --judge-model sonnet --ablation none \
  --max-cost-usd 5 --allow-tools "Read(/$PWD/**)" --json "$out/result.json" --output-dir "$out" "$@" || true

echo "| Case | Score | Time to the prompt | Input tokens | Output tokens | USD |"
echo "|---|---|---|---|---|---|"
jq -r '.cases[] | [.name, ((.arms.with[0].score * 100 | round | tostring) + "%"), .arms.with[0].tracePath] | @tsv' "$out/result.json" |
  while IFS=$'\t' read -r name score trace; do
    # A case that crashed has no trace: say so and go on, so the table and the cleanup reach every case.
    [ -f "$trace" ] || { echo "| $name | $score | no trace | | | |"; continue; }
    jq -r --arg n "$name" --arg s "$score" 'select(.type == "result") |
      "| \($n) | \($s) | \(.duration_ms / 100 | round / 10) s | \([.modelUsage[] | .inputTokens + .cacheReadInputTokens + .cacheCreationInputTokens] | add) | \([.modelUsage[] | .outputTokens] | add) | \(.total_cost_usd * 1000 | round / 1000) |"' "$trace"
    # The kept run folder is sealed (mode 000); open it, then delete it once its numbers are printed.
    dir="${trace%/out/trace.jsonl}"
    chmod -R u+rwx "$dir" 2>/dev/null || true
    rm -rf "$dir"
  done
jq -r '"Overall \(.aggregates.overallScore * 1000 | round / 10)%, $\(.costUsd * 100 | round / 100) with the judge. Full result: '"$out"'/result.json"' "$out/result.json"
