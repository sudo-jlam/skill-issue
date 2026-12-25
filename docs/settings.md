# Settings

Change them in Claude Code with `/plugin`, then skill-issue, then Configure.

| Setting | Values | Default | What it does |
|---|---|---|---|
| Reply language | any language, or auto | auto | The language skill-issue talks to you in, and that the AI answers you in. auto: the language you write in. |
| Prompt language | auto, english, same as reply | auto | auto: English for coding agents (Claude Code, Claude API, Codex), your language for chat apps and for written content. When the prompt and reply languages differ, the prompt ends with "Reply in <reply language>." |
| Questions before writing | auto, always, never | auto | auto: none for a small, clear request, up to 4 short ones otherwise. Improve, at the end, asks a deeper round. never also holds for `/cook`, which then writes its guesses in the plan. |
| Under the prompt | summary, one line per choice, none | summary | What skill-issue writes under the prompt. |
| Refresh prompting notes | on, off | on | Re-read the vendors' prompting guides every 14 days and the skill catalog every 30, with a Claude in the background that uses your tokens. Off: use the notes shipped with the plugin. |
| Search skills.sh | on, off | on | Look up skills by known authors on skills.sh when the catalog has none, through the skill-issue server. Sends only the need in a few words ([privacy](privacy.md)). Off: the shipped catalog only. |

## For one run

Put a flag first, right after `/prompt`. It wins over the Questions setting for that run only; anywhere else in the request it is ordinary text.

| Flag | What it does |
|---|---|
| `-q`, `--quick` | No questions and a short prompt. It skips the vendor notes and the skill catalog. What only you know is left open, and the AI that runs the prompt asks you before it edits. |
| `--full` | Always asks, even when the request looks complete. With both flags, this one wins. |

## Update

```
claude plugin marketplace update skill-issue
claude plugin update skill-issue@skill-issue
```

Then run `/reload-plugins` or restart Claude Code. To skip these commands, turn on auto-update for the skill-issue marketplace in `/plugin`, then Marketplaces, or say yes when setup offers it. Claude Code then checks for a new version in the background and loads it at the next start or `/reload-plugins`. Your settings, profile and rules are kept.

## After a reinstall

The values live in `pluginConfigs."skill-issue@skill-issue"` of `~/.claude/settings.json`. A reinstall drops them. Set them again with Configure, or pipe them back in:

```
claude plugin configure skill-issue@skill-issue --values-stdin
```
