updated: 2026-12-22
# Native Claude Code features

Claude Code target only. Add a feature when its trigger fits. Sources are pages under https://code.claude.com/docs/en

## Starting the session
Sources: /cli-reference /model-config /permission-modes /commands /skills
- Put `--model`, `--effort`, `--permission-mode plan` or `-w <name>` on the run command; typed `/model` and `/effort` change the user's default.
- Effort: `medium` is the default; `high` or `xhigh` for subtle bugs and unfamiliar code, `low` for quick back-and-forth. For one hard message, write `ultrathink` in it.
- Vague, risky or multi-file: plan mode, plus "Show the plan and wait for my OK before editing"; `/plan` alone may not block edits.
- Auto mode is the usual start and rarely stops to ask: write "ask me before X" or "don't push", and name the exact branch or target of a risky step you allow.
- A `/command` runs only at the start of a message. Later in the text it only permits Claude to run it: keep punctuation off the name.

## Unattended (five conditions in types/loop.md)
Sources: /goal /scheduled-tasks /routines /cli-reference
- `/goal <condition>` is the whole prompt: one end state, the command whose output proves it, what must not change, "or stop after 20 turns". With `-p`, add `--permission-mode auto`.
- `/loop 15m <prompt>`: poll CI, a deploy or a PR while the session stays open. To work through a plan file, use `/goal`.
- `/schedule`: laptop closed; runs in the cloud on a fresh clone, no local files, acts as the user.
- `claude -p` batch: `--max-turns`, `--max-budget-usd`, `--allowedTools`.

## Many agents
Sources: /best-practices /workflows /worktrees /commands /interactive-mode
- "Use a subagent to ...": noisy search, independent parts, a fresh reviewer (tell it to skip style). Not smarter.
- "Use a workflow to ...", only when the user asks: audit, big migration; try a small slice first. `/deep-research <question>` as the whole prompt: cited report.
- `/batch <change>`: one mechanical change, 5 to 30 units.
- Worktree: no `.env` or dependencies; say how to install.
- Long build or test: "Run it in the background and report."

## Finishing
Sources: /code-review-local /ship-command /checkpointing /commands /best-practices
- "Then run /code-review on the diff" only when the user asks for a review, or the change handles logins or secrets, deletes or migrates stored data, or spans many files: it doubles the time and cost of a small change, where tests and a real run are enough. New commands, prices and rules in a small app count as small. Also /simplify (cleanup only) or /security-review (auth, input, secrets; needs `origin`).
- App or UI change: "Use /run and show it working."
- `/ship`, typed by the user: PR, review, CI watch. In a public repo, commit on a branch first.
- Bold attempt: "Commit before the risky part"; `/rewind` misses files changed only by Bash.
- A rule with no exceptions: a hook or deny rule, offered as a separate setup step.
