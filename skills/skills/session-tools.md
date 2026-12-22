# Session tools

A session tool is a plugin whose hooks or MCP server act in every session: the catalog lines tagged `#session`. It gains only when the user's habits match its signal and costs tokens in every session otherwise, so it is offered on a signal, and installed only after the user's OK. Setup and /skill-issue:skills both follow this file.

## Offer

1. Grep `#session` in the catalog (`${CLAUDE_PLUGIN_DATA}/catalog.md`, else `${CLAUDE_PLUGIN_ROOT}/skills/prompt/catalog.md`).
2. Match each line's signal against the evidence: the frictions from the interview or the profile's Dislikes, what the user does (code or not), and the counts from `signals.sh` (big_share above 5%, compactions, too_long, edit_lines).
3. Drop every tool `claude plugin list` shows installed (its name before the `@` in a `❯ <name>@<marketplace>` line), even when its signal matches, and every tool with no matching signal.
4. Keep at most 2, the strongest signal first, never two of the same style: two reply-style tools give conflicting reply rules, so keep the one with the stronger signal. When a kept tool has the style of an installed one, or its catalog line names an overlap with one, flag it in its line.
5. Nothing left: no offer and no line about it.

Each offer, in plain words: what it does; "runs in every session through hooks, not in your prompt"; what it hooks; its always-on token cost; its measured gain, or "not measured", with "your gain can differ"; its install command; a markdown link to its GitHub repository.

## Install

For each tool the user picked: run the catalog line's install command, then append to `${CLAUDE_PLUGIN_DATA}/session-tools.md`:

```markdown
## <tool>
installed: <today>
plugin: <plugin>@<marketplace>
style: <reply | code | context>
```

Say the tool is live in a new session or after `/reload-plugins`.

## Keep or remove

For each installed tool: its always-on cost and its measured gain, both from its catalog line ("not measured" when it has none), then one question, "Keep it?", with Keep and Remove. Counts from before and after an install differ by about as much when nothing changed, so give no verdict from them.

Remove: `claude plugin uninstall <plugin>`, only after the user's OK, then delete its entry.
