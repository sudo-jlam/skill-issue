#!/usr/bin/env bash
# Real claude -p runs of /prompt, /skill-issue:setup and /skill-issue:skills on fixtures, for what eval runs cannot
# reach: eval runs deny the plugin data folder and, without a sandbox backend, the shell.
# Each run loads this repo with --plugin-dir and none of your installed plugins (--setting-sources project), so its
# data folder is a throwaway one (<config>/plugins/data/skill-issue-inline), never your own. A fake `claude` first on
# PATH answers `plugin list` and `plugin details` from fixtures and refuses everything else, so nothing gets installed;
# no Write or Edit is allowed. Each run is capped at $0.80; the four cost about $0.60 on Sonnet.
# Usage: scripts/fixture-runs.sh [first-run|update|setup-installed|skills-7day ...]   (GNU date)
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
real="$(command -v claude)"
data="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/data/skill-issue-inline"
rmdir "$data" 2>/dev/null || true # an empty leftover holds nothing
if [ -e "$data" ]; then echo "$data exists; move it away first" >&2; exit 1; fi
fx="$(mktemp -d)"
out="$repo/evals/results/fixtures-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out" "$fx/bin" "$fx/projects/p" "$fx/work"
trap 'rm -rf "$fx" "$data"' EXIT

cat > "$fx/bin/claude" <<'SHIM'
#!/usr/bin/env bash
case "$1 $2" in
  "plugin list") cat "$FIXTURE_PLUGINS" ;;
  "plugin details") echo "$3 (fixture). Projected token cost: Always-on: ~600 tok" ;;
  *) echo "fixture claude: refused: $*" >&2; exit 1 ;;
esac
SHIM
chmod +x "$fx/bin/claude"
plugins() { for p in "$@"; do printf '  ❯ %s\n    Version: 1.0.0\n    Scope: user\n    Status: ✔ enabled\n\n' "$p"; done > "$fx/plugins.txt"; }

# Transcripts: long replies and "too long" complaints before the install 8 days ago, short replies after.
installed="$(date -d '-8 days' +%F)"
for i in 1 2 3 4 5 6; do
  for when in "$(date -d '-12 days' +%F)" "$(date -d "-$i days" +%F)"; do
    len=$([ "$when" \< "$installed" ] && echo 900 || echo 300)
    text="$(printf 'w%.0s' $(seq "$len"))"
    printf '{"type":"user","sessionId":"%s-%s","timestamp":"%sT10:00:00Z","message":{"role":"user","content":"%s"}}\n' "$when" "$i" "$when" "$([ "$len" = 900 ] && echo 'too long, again' || echo 'thanks')"
    printf '{"type":"assistant","sessionId":"%s-%s","timestamp":"%sT10:00:01Z","message":{"role":"assistant","content":[{"type":"text","text":"%s"}]}}\n' "$when" "$i" "$when" "$text"
  done
done > "$fx/projects/p/s.jsonl"

run() { # name, prompt
  ( cd "$fx/work" && PATH="$fx/bin:$PATH" FIXTURE_PLUGINS="$fx/plugins.txt" SIGNALS_PROJECTS="$fx/projects" \
    "$real" -p --setting-sources project --plugin-dir "$repo" --output-format json --no-session-persistence --max-budget-usd 0.8 \
    --allowedTools Read Glob Grep Skill "Bash(claude plugin list:*)" "Bash(claude plugin details:*)" "Bash(uname:*)" "Bash(wc:*)" \
      "Bash(date:*)" "Bash(rg:*)" "Bash(ls:*)" "Bash(bash $repo/skills/skills/signals.sh:*)" "Bash($repo/skills/skills/signals.sh:*)" \
    <<<"$2" ) > "$out/$1.json" 2> "$out/$1.err" || true
  jq -r '.result // ""' "$out/$1.json" > "$out/$1.md"
  printf '%s: $%s, ' "$1" "$(jq -r '.total_cost_usd // 0 | . * 1000 | round / 1000' "$out/$1.json")"
}
failed=0
# An empty or failed run is a FAIL: several checks only look for text that must be absent.
verdict() {
  if grep -q . "$out/$1.md" && jq -e '.is_error != true' "$out/$1.json" >/dev/null && eval "$2"; then echo "PASS $1"
  else failed=1; echo "FAIL $1 (see $out/$1.md and $1.err)"; fi; }
first_before() { # the first code fence comes before the first match of $2 in file $1
  awk -v pat="$2" '/```/ && !f { f = NR } $0 ~ pat && !s { s = NR } END { exit !(f && s && f < s) }' "$1"; }

for check in "${@:-first-run update setup-installed skills-7day}"; do
  for c in $check; do
    rm -rf "$data"; mkdir -p "$data"; plugins skill-issue@skill-issue
    case "$c" in
      first-run)
        run first-run "/skill-issue:prompt the gap under the bluetooth panel looks off"
        verdict first-run "first_before '$out/first-run.md' 'skill-issue:setup'" ;;
      update)
        echo 0.0.1 > "$data/.version"; : > "$data/.setup-tip"
        run update "/skill-issue:prompt rename my holiday photos by date"
        verdict update "grep -qi 'Updated to [0-9]' '$out/update.md'" ;;
      setup-installed)
        plugins skill-issue@skill-issue context-mode@context-mode
        run setup-installed "/skill-issue:setup I code every day in a big monorepo. Test logs are huge and long sessions lose track. Replies are fine as they are."
        verdict setup-installed "! grep -qi 'plugin install context-mode' '$out/setup-installed.md' && ! grep -qi 'plugin install caveman' '$out/setup-installed.md'" ;;
      skills-7day)
        plugins skill-issue@skill-issue context-mode@context-mode caveman@caveman ponytail@ponytail
        printf '## caveman\ninstalled: %s\nplugin: caveman@caveman\nstyle: reply\nbaseline: sessions=6 tool_results=0 big_results=0 big_share=0%% replies=6 reply_chars=900 compactions=0 too_long=6 edits=0 edit_lines=0\n' "$installed" > "$data/session-tools.md"
        run skills-7day "/skill-issue:skills check my skills and session tools. Reply in English."
        verdict skills-7day "grep -qi 'before' '$out/skills-7day.md' && grep -qi 'after' '$out/skills-7day.md' && grep -q '300' '$out/skills-7day.md' && grep -qi 'overlap' '$out/skills-7day.md' && ! grep -qi 'plugin install context-mode' '$out/skills-7day.md'" ;;
    esac
  done
done
echo "Outputs: $out"
exit "$failed"
