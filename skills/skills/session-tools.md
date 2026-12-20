# Session tools

A session tool is a plugin whose hooks or MCP server act in every session: the catalog lines tagged `#session`. It gains only when the user's habits match its signal and costs tokens in every session otherwise, so it is offered on a signal, installed only after the user's OK, and checked after 7 days. Setup and /skill-issue:skills both follow this file.

## Offer

1. Grep `#session` in the catalog (`${CLAUDE_PLUGIN_DATA}/catalog.md`, else `${CLAUDE_PLUGIN_ROOT}/skills/prompt/catalog.md`).
2. Match each line's signal against the evidence: the frictions from the interview or the profile's Dislikes, what the user does (code or not), and the counts from `signals.sh` (big_share above 5%, compactions, too_long, edit_lines).
3. Drop every tool `claude plugin list` shows installed (its name before the `@` in a `❯ <name>@<marketplace>` line), even when its signal matches, and every tool with no matching signal.
4. Keep at most 2, the strongest signal first, never two of the same style: two reply-style tools give conflicting reply rules, so keep the one with the stronger signal. When a kept tool has the style of an installed one, or its catalog line names an overlap with one, flag it in its line.
5. Nothing left: no offer and no line about it.

Each offer, in plain words: what it does; "runs in every session through hooks, not in your prompt"; what it hooks; its always-on token cost; its measured gain, or "not measured", with "your gain can differ: /skill-issue:skills checks it after 7 days"; its install command; a markdown link to its GitHub repository.

## Install

For each tool the user picked: run the catalog line's install command, then append to `${CLAUDE_PLUGIN_DATA}/session-tools.md`:

```markdown
## <tool>
installed: <today>
plugin: <plugin>@<marketplace>
style: <reply | code | context>
baseline: <the signals.sh line for the 14 days before today>
```

The baseline holds counts only. Say the tool is live in a new session or after `/reload-plugins`.

## Check after 7 days

For each entry installed 7 or more days ago:

1. Run `bash ${CLAUDE_PLUGIN_ROOT}/skills/skills/signals.sh <installed date>`.
2. One table per tool: signal, before (the baseline), after. The windows differ in length (14 days before, the days since install after), so compare counts per session: compactions, too_long and big_results divided by the window's sessions; big_share, reply_chars and edit_lines are already averages. Rows: sessions, then its style's signals first (context: big_share, compactions; reply: reply_chars, too_long; code: edit_lines), then the rest.
3. Verdict, on those per-session numbers: gain when its style's signals moved the right way (down); no gain when they did not; "too few sessions to tell" with fewer than 5 sessions since install.
4. Add `checked: <today>, <verdict>` to the entry.

For a tool with no gain, offer its removal, `claude plugin uninstall <plugin>`, and run it only after the user's OK; then remove its entry.
