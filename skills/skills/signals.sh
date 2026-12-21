#!/usr/bin/env bash
# Counts from local Claude Code transcripts between two dates, for the session-tools check.
# Usage: signals.sh <from YYYY-MM-DD> [<to YYYY-MM-DD>, default now]
# Prints one line of counts. Never prints message text, paths or names.
set -euo pipefail
from="${1:?usage: signals.sh <from YYYY-MM-DD> [<to YYYY-MM-DD>]}"
to="${2:-9999-12-31}"
# SIGNALS_PROJECTS points at a folder of fixture transcripts, for tests.
root="${SIGNALS_PROJECTS:-${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects}"
files=() # no mapfile: macOS ships bash 3.2
while IFS= read -r f; do files+=("$f"); done < <(find "$root" -mindepth 2 -maxdepth 2 -name '*.jsonl' -newermt "$from" 2>/dev/null)
if [ "${#files[@]}" -eq 0 ]; then echo "sessions=0"; exit 0; fi
# -R reads raw lines and fromjson? skips one that does not parse, such as a last line cut by a crash
jq -nrR --arg from "$from" --arg to "$to" '
  def userText: .type == "user" and (.message.content | type) == "string" and (.isMeta | not)
    and (.message.content | startswith("<") | not);
  reduce (inputs | fromjson? | select((.timestamp // "") >= $from and (.timestamp // "") < $to)) as $e (
    {s: {}, tr: 0, big: 0, rep: 0, repc: 0, comp: 0, long: 0, ed: 0, edl: 0};
    .s[$e.sessionId // "?"] = 1
    | if $e.type == "system" and $e.subtype == "compact_boundary" then .comp += 1 else . end
    | if ($e | userText) and ($e.message.content | test("too long|too verbose|shorter|tl;?dr|trop long|plus court|demasiado largo|zu lang"; "i"))
      then .long += 1 else . end
    | if ($e.message.content | type) == "array" then
        reduce $e.message.content[] as $c (.;
          if $c.type == "tool_result" then .tr += 1 | (if ($c.content | tostring | length) > 4000 then .big += 1 else . end)
          elif $c.type == "text" and $e.type == "assistant" then .rep += 1 | .repc += ($c.text | length)
          elif $c.type == "tool_use" and ($c.name == "Edit" or $c.name == "Write") then
            .ed += 1 | .edl += (($c.input.new_string // $c.input.content // "") | split("\n") | length)
          else . end)
      else . end)
  | "sessions=\(.s | length) tool_results=\(.tr) big_results=\(.big) big_share=\(if .tr > 0 then (.big * 1000 / .tr | round / 10) else 0 end)% replies=\(.rep) reply_chars=\(if .rep > 0 then (.repc / .rep | round) else 0 end) compactions=\(.comp) too_long=\(.long) edits=\(.ed) edit_lines=\(if .ed > 0 then (.edl / .ed | round) else 0 end)"
' "${files[@]}"
